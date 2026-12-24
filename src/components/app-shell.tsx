import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Moon, Settings2, Sun } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DEFAULT_GITHUB_USERNAME, DEFAULT_HACKERRANK_USERNAME, settingsQuery } from "@/lib/data";

const NAV_LINK =
  "rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground";
const NAV_ACTIVE = { className: "bg-card text-foreground shadow-soft" };

export function BrandMark() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid size-8 place-items-center rounded-xl bg-primary font-display text-lg text-primary-foreground">
        P<span className="absolute right-1 bottom-1 size-1.5 rounded-full bg-signal" />
      </span>
      <span className="font-display text-xl tracking-tight">Execution OS</span>
    </span>
  );
}

export function AppShell({ email, children }: { email: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background bg-aurora">
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 lg:px-10">
        <Link to="/dashboard" aria-label="Execution OS home">
          <BrandMark />
        </Link>
        <nav className="order-3 flex w-full items-center gap-1 rounded-full bg-secondary/70 p-1 sm:order-none sm:w-auto">
          <Link to="/dashboard" className={NAV_LINK} activeProps={NAV_ACTIVE}>
            Command Center
          </Link>
          <Link to="/glossary" className={NAV_LINK} activeProps={NAV_ACTIVE}>
            Glossary
          </Link>
        </nav>
        <div className="flex items-center gap-1">
          <SyncSourcesDialog />
          <ThemeToggle />
          <SignOutButton email={email} />
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 pb-24 lg:px-10">{children}</main>
    </div>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  };
  return (
    <Button variant="ghost" size="icon" className="rounded-full" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}

function SignOutButton({ email }: { email: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
  return (
    <Button variant="ghost" size="icon" className="rounded-full" onClick={() => void signOut()} aria-label={`Sign out ${email}`} title={`Sign out ${email}`}>
      <LogOut className="size-4" />
    </Button>
  );
}

function SyncSourcesDialog() {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery(settingsQuery);
  const [open, setOpen] = useState(false);
  const [github, setGithub] = useState("");
  const [hackerrank, setHackerrank] = useState("");
  const [saving, setSaving] = useState(false);

  const onOpenChange = (next: boolean) => {
    if (next) {
      setGithub(settings?.github_username ?? DEFAULT_GITHUB_USERNAME);
      setHackerrank(settings?.hackerrank_username ?? DEFAULT_HACKERRANK_USERNAME);
    }
    setOpen(next);
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("user_settings").upsert({
      github_username: github.trim() || null,
      hackerrank_username: hackerrank.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error("Could not save your usernames.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["settings"] });
    toast.success("Sync sources saved. Use Sync now to refresh.");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Sync sources">
          <Settings2 className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl border-0 shadow-lift sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">Sync sources</DialogTitle>
          <DialogDescription>
            The public profiles checked for your commits and solved SQL problems.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="gh-user">GitHub username</Label>
            <Input id="gh-user" value={github} onChange={(e) => setGithub(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hr-user">HackerRank username</Label>
            <Input id="hr-user" value={hackerrank} onChange={(e) => setHackerrank(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button className="rounded-full" onClick={() => void save()} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
