"use client";

import { useState } from "react";
import { Bookmark, BriefcaseBusiness, Check, FileText, Link2, Mail, MapPin, MessageSquare, Users } from "lucide-react";
import { KokomiWordmark } from "@/components/brand/kokomi-logo";

const views = [
  { label: "Job report", icon: BriefcaseBusiness },
  { label: "Contacts", icon: Users },
  { label: "Email draft", icon: Mail },
] as const;

export function WorkflowPreview() {
  const [view, setView] = useState(0);
  return (
    <div className="preview-stage" id="preview">
      <div className="preview-window">
        <aside className="preview-sidebar" aria-label="Example workspace navigation">
          <KokomiWordmark size="sm" />
          <div className="preview-side-items">
            <span><MessageSquare size={15} /> Assistant</span>
            <span><BriefcaseBusiness size={15} /> Discover jobs</span>
            <span><Bookmark size={15} /> Saved roles</span>
          </div>
          <div className="preview-sidebar-label">Example workspace</div>
        </aside>
        <div className="preview-main">
          <div className="preview-titlebar"><span>Workspace preview</span><span className="preview-sample">Sample data</span></div>
          <div className="preview-body">
            <div className="preview-url"><Link2 size={16} /><span>linkedin.com/jobs/view/…</span><Check size={15} className="preview-check" /></div>
            <div className="preview-tabs" aria-label="Preview sections">
              {views.map(({ label, icon: Icon }, index) => (
                <button key={label} type="button" aria-pressed={view === index} onClick={() => setView(index)}><Icon size={15} />{label}</button>
              ))}
            </div>
            <div className="preview-content" aria-live="polite">
              {view === 0 && <>
                <div className="preview-section-label">Job report</div>
                <h3>Frontend Engineer</h3>
                <p className="preview-muted">Acme Studio <span>·</span> <MapPin size={14} /> Remote</p>
                <div className="preview-detail"><span>Key skills</span><div className="preview-tags"><b>React</b><b>TypeScript</b><b>CSS</b></div></div>
              </>}
              {view === 1 && <>
                <div className="preview-section-label">Contact information</div>
                <h3>Acme Studio careers</h3>
                <p className="preview-muted">Company recruitment inbox</p>
                <div className="preview-detail"><span>Source status</span><div className="preview-tags"><b>Public source</b><b>Example contact</b></div></div>
              </>}
              {view === 2 && <>
                <div className="preview-section-label">Email draft</div>
                <h3>Frontend Engineer application</h3>
                <p className="preview-muted">To the Acme Studio hiring team</p>
                <div className="preview-detail"><span>Draft preview</span><p>Hello, I’m interested in the Frontend Engineer role. My experience with React and TypeScript aligns with the position.</p></div>
              </>}
            </div>
            <div className="preview-foot"><FileText size={14} /> Interactive example · no live search</div>
          </div>
        </div>
      </div>
    </div>
  );
}
