"""Run against a local Vite server with Python Playwright installed."""
import json
import os
from playwright.sync_api import sync_playwright, expect

url = os.getenv("NOTEBOOK_URL", "http://127.0.0.1:4173")
key = "notebook-expense-tracker-v1"

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 375, "height": 740}, timezone_id="Asia/Kolkata")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.set_default_timeout(30000)

    def button(label):
        return page.get_by_role("button", name=label, exact=True)

    def data():
        return page.evaluate("k=>JSON.parse(localStorage.getItem(k))", key)

    def upload(value):
        page.locator('input[type=file]').set_input_files({
            "name": "backup.json", "mimeType": "application/json",
            "buffer": json.dumps(value).encode()
        })

    page.goto(url)
    page.evaluate("sessionStorage.setItem('notebook-selected-month','2026-01')")
    page.reload()
    button("+ Add Expense").click()
    date = page.get_by_role("dialog").locator("input[type=date]")
    assert date.input_value().startswith("2026-01")
    date.fill("2026-01-31")
    page.locator("input[type=number]").fill("300")
    boxes = page.get_by_role("checkbox")
    boxes.first.check()
    boxes.last.check()
    page.locator("input[type=number]").last.fill("3")
    boxes.first.uncheck()
    button("Add").click()
    assert list(data()["months"]) == ["2026-01"]
    button("Edit").click()
    date.fill("2026-02-01")
    button("Save").click()
    assert not data()["months"]["2026-01"]["entries"]
    assert len(data()["months"]["2026-02"]["entries"]) == 1
    page.goto(url + "/budget-planning")
    expect(page.get_by_text("February 2026")).to_be_visible()
    page.get_by_label("Budget category").select_option(label="Food")
    page.get_by_label("Budget amount", exact=True).fill("1250")
    button("+ Add Budget").click()
    expect(page.get_by_label("Food expense budget", exact=True)).to_have_value("1250")
    page.goto(url + "/settings")
    with page.expect_download() as download:
        button("Export Data").click()
    backup = json.loads(download.value.path().read_text())
    assert backup["budgets"]["2026-02"][0]["budgetAmount"] == 1250
    upload({"months": {}, "settings": {}})
    expect(page.get_by_text("Invalid backup.", exact=False)).to_be_visible()
    assert data() == backup
    page.on("dialog", lambda dialog: dialog.accept())
    button("Clear All Data").click()
    upload(backup)
    expect(button("Replace")).to_be_visible()
    assert data() is None
    button("Replace").click()
    assert data() == backup
    button("Restore previous snapshot").click()
    assert not data()["months"]
    upload(backup)
    button("Merge").click()
    assert data() == backup

    # Repeat the upgrade with a real v1.1-shaped backup.
    old = {k: v for k, v in backup.items() if k in ("months","settings","budgets")}
    old["version"] = 2
    upload(old)
    button("Replace").click()
    assert data() == backup
    button("Log").click()
    button("Delete").click()
    button("Undo").click()
    assert data() == backup
    page.goto(url + "/budget-planning")
    page.get_by_text("Budget templates", exact=True).click()
    page.get_by_label("Template name").fill("Essentials")
    button("Save template").click()
    button("▶").click()
    page.get_by_text("Budget templates", exact=True).click()
    page.get_by_label("Choose template").select_option(label="Essentials")
    button("Apply to March 2026").click()
    assert data()["budgets"]["2026-03"] == backup["budgets"]["2026-02"]
    assert "2026-03" not in data()["months"]
    button("◀").click()
    limit = page.get_by_label("Food expense budget", exact=True)
    limit.fill("200")
    limit.blur()
    expect(page.get_by_text("Over by ₹100", exact=False).first).to_be_visible()
    page.goto(url + "/")
    expect(page.get_by_text("Food over by ₹100")).to_be_visible()
    button("Delete").click()
    expect(button("Edit")).to_have_count(0)
    button("Undo").click()
    expect(button("Edit")).to_be_visible()
    page.get_by_label("Search transactions").fill("FOOD 300")
    button("Income").click()
    expect(button("Export CSV")).to_be_disabled()
    button("Expense").click()
    expect(button("Export CSV")).to_be_enabled()
    with page.expect_download() as filtered:
        button("Export CSV").click()
    assert "2026-02-01,expense,actual" in filtered.value.path().read_text()
    page.locator("summary").first.click()
    page.get_by_label("Entry status").select_option("planned")
    expect(button("Export CSV")).to_be_disabled()
    button("Reset filters").click()
    expect(button("Export CSV")).to_be_enabled()
    button("▶").click()
    expect(button("Export CSV")).to_be_disabled()
    page.get_by_label("Search period").select_option("all")
    expect(button("Edit")).to_be_visible()
    button("◀").click()
    page.goto(url + "/settings")
    with page.expect_download() as all_csv:
        button("Export all transactions as CSV").click()
    assert all_csv.value.path().read_bytes() == filtered.value.path().read_bytes()
    with page.expect_download() as updated:
        button("Export Data").click()
    assert json.loads(updated.value.path().read_text())["templates"][0]["name"] == "Essentials"

    # Load a v1.2 export and populate a second account before going offline.
    v3 = {k:v for k,v in data().items() if k in ("months","settings","budgets","templates")}
    upload(dict(v3, version=3))
    button("Replace").click()
    assert data()["accounts"][0]["id"] == "main"
    expect(page.get_by_text("Ready for offline use.")).to_be_visible(timeout=20000)
    assert page.evaluate("navigator.serviceWorker.controller !== null")
    assert page.evaluate("document.querySelector('link[rel=manifest]').href.endsWith('/manifest.webmanifest')")
    page.context.set_offline(True)
    assert page.goto(url + "/accounts").from_service_worker
    page.get_by_label("Account name").fill("Bank")
    page.get_by_label("Starting balance").fill("10000")
    button("Add account").click()
    page.get_by_label("From account").select_option(label="Bank")
    page.get_by_label("To account").select_option(label="Main")
    page.get_by_label("Transfer amount").fill("2500")
    button("Record transfer").click()
    assert len(data()["transfers"]) == 1
    expect(page.get_by_text("Combined balance · ₹9,700.00")).to_be_visible()
    page.goto(url + "/goals")
    page.get_by_label("Goal name").fill("New bicycle")
    page.get_by_role("combobox",name="Account",exact=True).first.select_option(label="Bank")
    page.get_by_label("Target amount").fill("5000")
    button("Create goal").click()
    page.get_by_label("Contribution").fill("500")
    button("Update savings").click()
    assert data()["goals"][0]["saved"] == 500
    page.goto(url + "/payments")
    page.get_by_label("Description").fill("Monthly bill")
    page.get_by_role("combobox",name="Account",exact=True).first.select_option(label="Bank")
    page.get_by_label("First due date").fill("2026-01-31")
    page.get_by_label("Payment amount").fill("50")
    page.get_by_label("Occurrences").fill("3")
    button("Create schedule").click()
    expect(button("Mark paid")).to_have_count(3)
    page.get_by_label("Payment date").first.fill("2026-01-31")
    button("Mark paid").first.click()
    expect(button("Mark paid")).to_have_count(2)
    button("Paid").click()
    expect(page.get_by_text("₹50.00 on 2026-01-31")).to_be_visible()
    page.goto(url + "/analytics")
    page.get_by_label("Trend account").select_option(label="Bank")
    page.get_by_label("Trend period").select_option("3")
    expect(page.get_by_text("Spent · ₹50",exact=True)).to_be_visible()
    page.get_by_label("Metric").select_option("balance")
    page.goto(url + "/")
    page.reload()
    expect(page.get_by_text("Closing balance · ₹9,650")).to_be_visible()
    page.goto(url + "/settings")
    with page.expect_download() as complete:
        button("Export Data").click()
    saved = json.loads(complete.value.path().read_text())
    button("Clear All Data").click()
    upload(saved)
    button("Replace").click()
    assert data() == saved
    print("Offline ledger and v2 backup passed")

    for path in ["/", "/analytics", "/budget-planning", "/settings", "/accounts", "/goals", "/payments"]:
        assert page.goto(url + path).from_service_worker
        if path in ("/","/budget-planning"):
            page.locator("summary").first.click()
        if path == "/settings":
            button("Log").click()
        expect(page.locator("main")).to_be_visible()
        for width in (320, 375, 430, 768, 1024, 1440):
            page.set_viewport_size({"width": width, "height": 740})
            page.wait_for_timeout(200)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (path, width)
            assert page.evaluate("""[...document.querySelectorAll('main button, nav a, main input, main select')]
              .filter(e=>e.offsetWidth).every(e=>{
                const r=e.getBoundingClientRect();
                return r.left>=0 && r.right<=innerWidth+1
              })"""), (path, width, "control clipped")
        print(path, "layout passed")
    assert not errors, errors
    browser.close()
