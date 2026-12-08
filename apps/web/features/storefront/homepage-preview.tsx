"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Catalog, HomepageConfig } from "@dineflow/contracts";
import { HomepageRenderer } from "./homepage-renderer";

// A separate viewport prevents workspace typography/media queries leaking into
// the storefront preview. Only the shared React renderer enters this document.
export function HomepagePreview({ config, catalog, mobile }: {
  config: HomepageConfig; catalog: Catalog; mobile: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const prepare = () => {
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    doc.documentElement.lang = "id";
    doc.head.replaceChildren(...Array.from(document.querySelectorAll('link[rel="stylesheet"]'), link => link.cloneNode(true)));
    setTarget(doc.body);
  };
  useEffect(() => { prepare(); }, []);
  return <div className="homepage-preview-scroll">
    <iframe ref={frame} title="Preview homepage" sandbox="allow-same-origin" onLoad={prepare}
      style={{ width: mobile ? 375 : 1100, height: 760, border: 0 }} />
    {target && createPortal(<main inert className={`guest theme-${catalog.outlet.theme}`}
      style={{ borderTop: `5px solid ${catalog.outlet.primaryColor || "#245c48"}` }}>
      <HomepageRenderer config={config} catalog={catalog} />
    </main>, target)}
  </div>;
}
