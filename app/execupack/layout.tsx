import HomeShell from "@/components/home/HomeShell";

// ExecuPack's own page, so the header marks ExecuPack as the current project.
export default function ExecuPackLayout({ children }: { children: React.ReactNode }) {
  return <HomeShell current="execupack">{children}</HomeShell>;
}
