import { PropsWithChildren, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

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
        <div className="mx-auto flex flex-col lg:flex-row items-center justify-between gap-1 px-2 lg:px-8 py-2">
          <a className="text-2xl font-bold font-hand tracking-[2px]" href="/">
            Notebook Budget
          </a>
          <nav className="flex items-center justify-around w-full lg:w-auto lg:gap-1">
            <Button
              asChild
              variant="ghost"
              className="font-hand px-1 lg:px-4 text-base sm:text-[20px] leading-5 font-medium"
            >
              <a href="/">Home</a>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="font-hand px-1 lg:px-4 text-base sm:text-[20px] leading-5 font-medium"
            >
              <a href="/budget-planning">Budget</a>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="font-hand px-1 lg:px-4 text-base sm:text-[20px] leading-5 font-medium"
            >
              <a href="/analytics">Analytics</a>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="font-hand px-1 lg:px-4 text-base sm:text-[20px] leading-5 font-medium"
            >
              <a href="/settings">Settings</a>
            </Button>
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
