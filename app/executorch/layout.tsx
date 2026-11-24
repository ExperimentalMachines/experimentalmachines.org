import HomeShell from "@/components/home/HomeShell";

export default function ExecuTorchLayout({ children }: { children: React.ReactNode }) {
  return <HomeShell current="execupack">{children}</HomeShell>;
}
