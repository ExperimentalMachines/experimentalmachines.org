import Moved, { movedMetadata } from "@/components/home/Moved";

const to = "/execupack/";
const title = "ExecuPack";

export const metadata = movedMetadata(to, title);

export default function Forward() {
  return <Moved to={to} title={title} />;
}
