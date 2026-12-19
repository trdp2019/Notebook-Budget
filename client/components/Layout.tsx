import { PropsWithChildren, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { NavLink } from "react-router-dom";

interface LayoutProps extends PropsWithChildren {
  headerRight?: ReactNode;
  className?: string;
}

export default function Layout({
  headerRight,
  children,
  className,
}: LayoutProps) {
  return (
    <div className={cn("min-h-screen bg-paper min-w-0", className)}>
      <header className="sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-background/60 bg-background/80 border-b">
        <div className="mx-auto flex flex-col xl:flex-row items-center justify-between gap-1 px-2 lg:px-8 py-2">
          <a className="text-2xl font-bold font-hand tracking-[2px]" href="/">
            Notebook Budget
          </a>
          <nav className="flex flex-wrap justify-center gap-x-4 sm:gap-x-5 font-hand text-lg">
            {[
              ["/", "Home"],
              ["/accounts", "Accounts"],
              ["/budget-planning", "Budget"],
              ["/payments", "Payments"],
              ["/goals", "Goals"],
              ["/analytics", "Analytics"],
              ["/settings", "Settings"],
            ].map(([path, title]) => (
              <NavLink
                reloadDocument
                key={path}
                to={path}
                className={({ isActive }) =>
                  "py-1 " +
                  (isActive
                    ? "text-blue-700 underline underline-offset-4"
                    : "hover:underline")
                }
              >
                {title}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">{headerRight}</div>
        </div>
      </header>
      <main className="w-full mx-auto px-2 sm:px-5 lg:px-8 py-4">
        {children}
      </main>
    </div>
  );
}
