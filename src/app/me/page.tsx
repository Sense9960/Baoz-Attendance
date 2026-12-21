import { redirect } from "next/navigation";

// The status panel now lives on the home page; keep old links/bookmarks working.
export default function MePage() {
  redirect("/");
}
