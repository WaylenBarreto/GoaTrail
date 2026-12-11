import { useState } from "react";
import { validateUploadedFile } from "./utils/fileValidation";
type Entry = {
  ack: string;
  description: string;
  amount: string;
  identifier: string;
};
export default function ComplaintImport({
  save,
}: {
  save: (entry: Entry) => Promise<void>;
}) {
  const [rows, setRows] = useState<Entry[]>([]),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function read(file: File) {
    setRows([]);
    setBusy(true);
    try {
      const checkRes = await validateUploadedFile(file, {
        allowed: ["csv", "pdf", "png", "jpeg"],
        maxBytes: 5_000_000,
      });
      if (!checkRes.valid) throw Error(checkRes.error || "Invalid import file.");
      if (file.name.toLowerCase().endsWith(".csv")) {
        const { default: parser } = await import("papaparse");
        const result = parser.parse<Entry>(await file.text(), {
          header: true,
          skipEmptyLines: true,
        });
        if (
          result.errors.length ||
          !["ack", "description", "amount", "identifier"].every((k) =>
            result.meta.fields?.includes(k),
          ) ||
          result.data.length > 100
        )
          throw Error(
            "Use columns ack,description,amount,identifier and up to 100 rows.",
          );
        setRows(result.data);
      } else {
        let description = "";
        if (file.type === "application/pdf") {
          const pdf = await import("pdfjs-dist");
          pdf.GlobalWorkerOptions.workerSrc = (
            await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
          ).default;
          const loading = pdf.getDocument({ data: await file.arrayBuffer() });
          const doc = await loading.promise;
          try {
            for (let n = 1; n <= Math.min(doc.numPages, 8); n++) {
              const page = await doc.getPage(n);
              const content = await page.getTextContent();
              description +=
                content.items
                  .map((item) => ("str" in item ? item.str : ""))
                  .join(" ") + " ";
            }
          } finally {
            await loading.destroy();
          }
        } else if (["image/png", "image/jpeg"].includes(file.type)) {
          const { createWorker } = await import("tesseract.js");
          const worker = await createWorker("eng");
          try {
            description = (await worker.recognize(file)).data.text;
          } finally {
            await worker.terminate();
          }
        } else throw Error("Choose CSV, PDF, PNG or JPEG.");
        setRows([
          {
            ack: description.match(/\b\d{14}\b/)?.[0] || "",
            description: description.trim().slice(0, 4000),
            amount: "",
            identifier: description.match(/[\w.-]+@[\w.-]+/)?.[0] || "",
          },
        ]);
      }
      setMessage("Review the extracted fields before saving.");
    } catch (err) {
      setMessage(String(err));
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    setBusy(true);
    try {
      for (const row of rows) await save(row);
      setRows([]);
      setMessage("Import complete.");
    } catch (err) {
      setMessage(String(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Import synthetic complaints</summary>
      <p>
        CSV columns: ack, description, amount in rupees, identifier. PDFs and
        images produce an editable draft.
      </p>
      <input
        type="file"
        disabled={busy}
        accept=".csv,.pdf,.png,.jpg,.jpeg"
        onChange={(e) => {
          if (e.target.files?.[0]) void read(e.target.files[0]);
        }}
      />
      {rows.map((row, index) => (
        <fieldset key={index}>
          {(Object.keys(row) as (keyof Entry)[]).map((key) => (
            <label key={key}>
              {key}
              <input
                className="block border w-full"
                value={row[key]}
                onChange={(e) =>
                  setRows(
                    rows.map((r, i) =>
                      i === index ? { ...r, [key]: e.target.value } : r,
                    ),
                  )
                }
              />
            </label>
          ))}
        </fieldset>
      ))}
      {!!rows.length && (
        <button disabled={busy} onClick={commit}>
          Confirm reviewed import
        </button>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
