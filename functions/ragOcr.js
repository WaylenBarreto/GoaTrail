import { createHash } from "node:crypto";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { createWorker } from "tesseract.js";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { BaseRetriever } from "@langchain/core/retrievers";
import { Document } from "@langchain/core/documents";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatGroq } from "@langchain/groq";
import { syncEvidenceToNeo4j } from "./neo4jGraph.js";

const hash = (value) => createHash("sha256").update(value).digest("hex");

export function extractSignalsFromText(text) {
  const upiMatches = text.match(/\b[\w.-]+@[\w.-]+\b/g) || [];
  const phoneMatches = text.match(/\b[6-9]\d{9}\b/g) || [];
  const utrMatches = text.match(/\b(?:UTR|RRN|TXN)[\s:-]*([A-Z0-9]{8,22})\b/gi) || [];
  const urlMatches = text.match(/https?:\/\/[^\s]+/gi) || [];
  return [...new Set([...upiMatches, ...phoneMatches, ...utrMatches, ...urlMatches])].slice(0, 20);
}

export async function extractDocumentText(bytes, fileName = "") {
  if (!bytes || bytes.length === 0) {
    throw new Error("Uploaded file is empty (0 bytes).");
  }
  if (bytes.length > 2_000_000) {
    throw new Error("Uploaded file exceeds 2 MB size limit.");
  }

  // Block disguised executables, ELF binaries, archives/APKs, and shell scripts
  const hex2 = bytes.subarray(0, 2).toString("hex");
  const hex4 = bytes.subarray(0, 4).toString("hex");
  if (
    hex2 === "4d5a" || // MZ (Windows EXE/DLL)
    hex4 === "7f454c46" || // ELF
    hex4 === "504b0304" || // ZIP/APK/JAR
    hex2 === "2321" // #!
  ) {
    throw new Error("Executable or archive payload detected and blocked.");
  }

  const lowerName = String(fileName || "").toLowerCase();
  const ext = lowerName.includes(".") ? lowerName.split(".").pop() : "";
  const isPdf = bytes.subarray(0, 5).toString() === "%PDF-";
  const isPng =
    bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
    bytes.subarray(12, 16).toString() === "IHDR";
  const isJpeg =
    bytes.subarray(0, 3).toString("hex") === "ffd8ff" &&
    bytes.length >= 16;

  let isTxt = false;
  if (ext === "txt" || ext === "csv" || !ext) {
    if (!bytes.includes(0)) {
      try {
        const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        if (/<\s*(script|iframe|svg|object|embed|!doctype\s+html|html)\b/i.test(decoded)) {
          throw new Error("HTML/script tags detected in text file and blocked.");
        }
        isTxt = decoded.trim().length > 0;
      } catch (err) {
        if (err instanceof Error && err.message.includes("HTML/script")) throw err;
        isTxt = false;
      }
    }
  }

  // Enforce extension matches genuine magic bytes when an extension is provided
  if (ext === "pdf" && !isPdf) {
    throw new Error("Invalid PDF: file signature does not match .pdf extension.");
  }
  if (ext === "png" && !isPng) {
    throw new Error("Invalid PNG: corrupted header or spoofed .png extension.");
  }
  if ((ext === "jpg" || ext === "jpeg") && !isJpeg) {
    throw new Error("Invalid JPEG: corrupted header or spoofed image extension.");
  }
  if ((ext === "txt" || ext === "csv") && !isTxt) {
    throw new Error("Invalid text/CSV file: must be non-empty UTF-8 plain text.");
  }
  if (!isPdf && !isPng && !isJpeg && !isTxt) {
    throw new Error("Unsupported file type. Upload genuine PDF, PNG, JPEG, TXT, or CSV.");
  }

  let text = "";
  let ocrMethod = "";

  if (isTxt) {
    text = bytes.toString("utf8").trim();
    ocrMethod = "utf8-text";
  } else if (isPdf) {
    try {
      const loading = pdfjs.getDocument({
        data: new Uint8Array(bytes),
        useSystemFonts: true,
        disableFontFace: true,
        verbosity: 0,
      });
      const doc = await loading.promise;
      try {
        const parts = [];
        for (let pageNo = 1; pageNo <= Math.min(doc.numPages, 15); pageNo++) {
          const page = await doc.getPage(pageNo);
          const content = await page.getTextContent();
          parts.push(
            content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
          );
        }
        text = parts.join("\n").trim();
        ocrMethod = text ? "pdfjs-text" : "pdf-metadata";
      } finally {
        await loading.destroy();
      }
    } catch {
      // Fallback gracefully if a PDF uses unsupported encoding/encryption so SHA-256 sealing still succeeds
      text = "";
      ocrMethod = "pdf-metadata";
    }
  } else {
    const worker = await createWorker("eng");
    try {
      const { data } = await worker.recognize(bytes);
      text = (data?.text || "").trim();
      ocrMethod = "tesseract-ocr";
    } finally {
      await worker.terminate();
    }
  }

  return {
    text,
    ocrMethod,
    charCount: text.length,
    extractedIdentifiers: extractSignalsFromText(text),
  };
}

export async function ingestDocumentForRag({
  db,
  caseId,
  fileName,
  category,
  note = "",
  uploadedAt,
  bytes,
}) {
  const sha256Hex = hash(bytes);
  const sha256 = `sha256:${sha256Hex}`;
  const extraction = await extractDocumentText(bytes, fileName);

  const combinedText = [
    `Document: ${fileName} | Category: ${category} | Case: ${caseId} | SHA256: ${sha256}`,
    note ? `Victim Note: ${note}` : "",
    extraction.text ? `Extracted OCR Text:\n${extraction.text}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 600,
    chunkOverlap: 100,
  });
  const docs = await splitter.createDocuments(
    [combinedText],
    [{ caseId, fileName, sha256, category, ocrMethod: extraction.ocrMethod }],
  );

  const batch = db.batch();
  const chunksCol = db.collection("portalRagChunks");
  docs.forEach((doc, idx) => {
    const chunkId = hash(`${caseId}:${sha256Hex}:${idx}`);
    batch.set(chunksCol.doc(chunkId), {
      caseId,
      sha256,
      fileName,
      category,
      ocrMethod: extraction.ocrMethod,
      chunkIndex: idx,
      text: doc.pageContent,
      createdAtMs: Date.now(),
    });
  });
  await batch.commit();

  const evidenceItem = {
    id: `ev-${Date.now()}`,
    fileName,
    fileSize:
      bytes.length < 1024
        ? `${bytes.length} B`
        : `${Math.ceil(bytes.length / 1024)} KB`,
    sha256,
    category,
    ...(note ? { note } : {}),
    uploadedAt,
    ocrMethod: extraction.ocrMethod,
    extractedTextPreview: extraction.text.slice(0, 400),
    chunkCount: docs.length,
    extractedIdentifiers: extraction.extractedIdentifiers,
  };

  await syncEvidenceToNeo4j(caseId, evidenceItem, extraction.extractedIdentifiers);
  return { evidenceItem, chunkCount: docs.length, extraction };
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9@._-]+/)
    .filter((t) => t.length >= 2);
}

class FirestoreCaseRetriever extends BaseRetriever {
  static lc_name() {
    return "FirestoreCaseRetriever";
  }
  lc_namespace = ["goatrail", "retrievers"];

  constructor({ db, caseId = "", k = 6 }) {
    super();
    this.db = db;
    this.caseId = caseId;
    this.k = k;
  }

  async _getRelevantDocuments(queryText) {
    let q = this.db.collection("portalRagChunks");
    if (this.caseId) {
      q = q.where("caseId", "==", this.caseId);
    }
    const snap = await q.limit(200).get();
    if (snap.empty) return [];

    const queryTokens = tokenize(queryText);
    const queryLower = queryText.toLowerCase();

    const scored = snap.docs.map((d) => {
      const data = d.data();
      const body = String(data.text || "");
      const bodyLower = body.toLowerCase();
      const bodyTokens = new Set(tokenize(body));

      let score = 0;
      for (const tok of queryTokens) {
        if (bodyTokens.has(tok)) score += 2;
        if (bodyLower.includes(tok)) score += 1;
      }
      if (queryLower.length > 3 && bodyLower.includes(queryLower)) {
        score += 5;
      }
      // Small baseline so when a user asks a general summary question over a single case,
      // chunks for that case are still retrieved in order.
      if (this.caseId && score === 0) {
        score = 0.1;
      }
      return {
        score,
        doc: new Document({
          pageContent: body,
          metadata: {
            caseId: data.caseId,
            fileName: data.fileName,
            sha256: data.sha256,
            chunkIndex: data.chunkIndex,
            category: data.category,
            ocrMethod: data.ocrMethod,
            score,
          },
        }),
      };
    });

    return scored
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, this.k)
      .map((item) => item.doc);
  }
}

export async function queryRagWithLangChain({ db, caseId = "", question }) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured in functions/.env.");
  }

  const retriever = new FirestoreCaseRetriever({ db, caseId, k: 6 });
  const docs = await retriever.invoke(question);

  if (!docs.length) {
    return {
      answer:
        "No uploaded victim document chunks were found for this query. Upload a PDF, PNG, JPEG, or TXT receipt/statement first so OCR and RAG indexing can extract its text.",
      citations: [],
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      retrievedChunks: 0,
    };
  }

  const context = docs
    .map(
      (d, i) =>
        `[Source ${i + 1} | Case: ${d.metadata.caseId} | File: ${d.metadata.fileName} | ${d.metadata.sha256} | Chunk #${d.metadata.chunkIndex}]\n${d.pageContent}`,
    )
    .join("\n\n---\n\n");

  const modelName = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const llm = new ChatGroq({
    apiKey,
    model: modelName,
    temperature: 0.1,
  });

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      "You are the GoaTrail Cyber Fraud Evidence Assistant. Answer the investigator or victim question using ONLY the provided OCR/document evidence sources below. Cite exact filenames and SHA-256 hashes (e.g. [receipt.png | sha256:...]). If the sources do not contain the requested fact, state clearly that it is not present in the uploaded documents. Never fabricate transaction IDs, account numbers, or amounts.",
    ],
    [
      "human",
      "Question: {question}\n\nEvidence Context:\n{context}",
    ],
  ]);

  const chain = prompt.pipe(llm).pipe(new StringOutputParser());
  const answer = await chain.invoke({ question, context });

  return {
    answer: answer.trim(),
    citations: docs.map((d) => ({
      caseId: d.metadata.caseId,
      fileName: d.metadata.fileName,
      sha256: d.metadata.sha256,
      chunkIndex: d.metadata.chunkIndex,
      ocrMethod: d.metadata.ocrMethod,
      excerpt: d.pageContent.slice(0, 240),
    })),
    model: modelName,
    retrievedChunks: docs.length,
  };
}
