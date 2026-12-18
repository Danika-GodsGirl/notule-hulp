"use client";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { useEffect } from "react";

export default function NotuleEditor({ html, onChange }: { html: string; onChange: (html: string) => void }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: html,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  // When a new notule is generated, load it into the editor
  useEffect(() => {
    if (editor && html !== editor.getHTML()) editor.commands.setContent(html, { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, editor]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            table: e.isActive("table"),
          }
        : null,
  });

  if (!editor) return <div className="page muted">Laai die redigeerder…</div>;
  const c = () => editor.chain().focus();
  const B = ({ on, label, title, run }: { on?: boolean; label: string; title: string; run: () => void }) => (
    <button type="button" className={`btn ${on ? "active" : ""}`} title={title} onMouseDown={(e) => e.preventDefault()} onClick={run}>
      {label}
    </button>
  );

  return (
    <div>
      <div className="toolbar">
        <B label="B" title="Vetdruk" on={state?.bold} run={() => c().toggleBold().run()} />
        <B label="I" title="Kursief" on={state?.italic} run={() => c().toggleItalic().run()} />
        <B label="O" title="Onderstreep" on={state?.underline} run={() => c().toggleUnderline().run()} />
        <B label="Opskrif" title="Nuwe item (bv. 5. KORRESPONDENSIE)" on={state?.h2} run={() => c().toggleHeading({ level: 2 }).run()} />
        <B label="Subpunt" title="Subpunt (bv. 5.1)" on={state?.h3} run={() => c().toggleHeading({ level: 3 }).run()} />
        <B label="• Lys" title="Kolpuntlys" on={state?.bullet} run={() => c().toggleBulletList().run()} />
        <B label="1. Lys" title="Genommerde lys" on={state?.ordered} run={() => c().toggleOrderedList().run()} />
        <B label="AKSIE DEUR" title="Voeg ’n AKSIE DEUR-reël in" run={() => c().insertContent("<p><strong>AKSIE DEUR: </strong></p>").run()} />
        <B
          label="+ Aksietabel"
          title="Voeg ’n aksietabel in"
          run={() =>
            c()
              .insertContent(
                "<table><tbody><tr><th><p>OPVOLGAKSIE</p></th><th><p>VERANTWOORDELIKE</p></th><th><p>SPERDATUM</p></th></tr><tr><td><p></p></td><td><p></p></td><td><p></p></td></tr></tbody></table>",
              )
              .run()
          }
        />
        {state?.table && (
          <>
            <B label="+ Ry" title="Voeg ’n ry by" run={() => c().addRowAfter().run()} />
            <B label="− Ry" title="Verwyder hierdie ry" run={() => c().deleteRow().run()} />
            <B label="✕ Tabel" title="Verwyder die tabel" run={() => c().deleteTable().run()} />
          </>
        )}
        <B label="↶" title="Ontdoen" run={() => c().undo().run()} />
        <B label="↷" title="Herdoen" run={() => c().redo().run()} />
      </div>
      <div className="page">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
