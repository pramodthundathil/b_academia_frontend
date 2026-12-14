import { CKEditor } from '@ckeditor/ckeditor5-react'
import { Alignment, AutoLink, Autoformat, BlockQuote, Bold, ClassicEditor, CodeBlock, Essentials, Heading, HorizontalLine, Indent, Italic, Link, List, Paragraph, PasteFromOffice, RemoveFormat, Strikethrough, Table, TableToolbar, Underline } from 'ckeditor5'
import 'ckeditor5/ckeditor5.css'
import { useState } from 'react'
import type { EditorProps } from './RichText'

const BASIC = ['bold', 'italic', 'underline', '|', 'bulletedList', 'numberedList', '|', 'codeBlock', 'insertTable', '|', 'undo', 'redo']
const FULL = ['heading', '|', 'bold', 'italic', 'underline', 'strikethrough', 'removeFormat', '|', 'link', 'bulletedList', 'numberedList', 'outdent', 'indent', 'alignment', '|', 'blockQuote', 'insertTable', 'codeBlock', 'horizontalLine', '|', 'undo', 'redo']

/** Loaded only when an editor is first shown. Use `RichTextEditor`, not this. */
export default function CkEditor({ id, label, value, onChange, small, disabled }: EditorProps) {
  // The editor keeps its own text; giving it a new value on every key press would move the cursor.
  const [start] = useState(value)
  return (
    <div id={id} className={small ? 'editor-small' : ''}>
      <CKEditor
        editor={ClassicEditor}
        data={start}
        disabled={disabled}
        config={{
          // Open-source licence. A paid key replaces it if the academy app stays closed-source.
          licenseKey: 'GPL',
          label,
          plugins: [Alignment, AutoLink, Autoformat, BlockQuote, Bold, CodeBlock, Essentials, Heading, HorizontalLine, Indent, Italic, Link, List, Paragraph, PasteFromOffice, RemoveFormat, Strikethrough, Table, TableToolbar, Underline],
          toolbar: small ? BASIC : FULL,
          heading: {
            options: [
              { model: 'paragraph', title: 'Paragraph', class: '' },
              { model: 'heading2', view: 'h2', title: 'Heading', class: '' },
              { model: 'heading3', view: 'h3', title: 'Small heading', class: '' },
            ],
          },
          table: { contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells'] },
          link: { defaultProtocol: 'https://' },
        }}
        onChange={(_, editor) => onChange(editor.getData())}
      />
    </div>
  )
}
