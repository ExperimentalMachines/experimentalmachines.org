import HomeShell from "@/components/home/HomeShell";

// The talk's results page, so it sits under Conferences in the header.
export default function ReuseLayout({ children }: { children: React.ReactNode }) {
  return <HomeShell current="conferences">{children}</HomeShell>;
}
