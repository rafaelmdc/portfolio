"use client";

import { usePathname } from "next/navigation";
import { fill } from "@/lib/text-defaults";

/** The 404's shell transcript: the command that was "typed" and the error it
    got, both naming the address the visitor actually asked for. */
export default function MissingPath({ cmd, err }: { cmd: string; err: string }) {
  const path = `~${usePathname() || "/"}`;
  return (
    <div className="nf-sh">
      <p>
        <span className="nf-ps">$</span> {fill(cmd, { path })}
      </p>
      {err ? <p className="nf-err">{fill(err, { path })}</p> : null}
    </div>
  );
}
