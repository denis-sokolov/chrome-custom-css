declare const CodeMirror: {
  fromTextArea: (
    element: HTMLTextAreaElement,
    options?: { autofocus?: boolean }
  ) => {
    getValue: () => string;
    setValue: (value: string) => void;
    on: (event: string, callback: () => void) => void;
  };
};

function loadScript(doc: Document, src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = doc.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    doc.head.appendChild(script);
  });
}

function loadStylesheet(doc: Document, href: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () =>
      reject(new Error(`Failed to load stylesheet: ${href}`));
    doc.head.appendChild(link);
  });
}

export async function setupCssEditor({
  doc,
  textarea,
  onChange,
  nestingLevel,
}: {
  doc: Document;
  textarea: HTMLTextAreaElement;
  onChange: (value: string) => void;
  nestingLevel: number;
}): Promise<{ setValue: (value: string) => void }> {
  const base = `${"../".repeat(nestingLevel)}node_modules/codemirror`;

  await loadStylesheet(doc, `${base}/lib/codemirror.css`);
  await loadScript(doc, `${base}/lib/codemirror.js`);
  await loadScript(doc, `${base}/mode/css/css.js`);
  await loadScript(doc, `${base}/addon/display/placeholder.js`);

  const editor = CodeMirror.fromTextArea(textarea, {
    autofocus: true,
  });

  editor.on("change", function () {
    onChange(editor.getValue());
  });

  return {
    setValue: (value: string) => editor.setValue(value),
  };
}
