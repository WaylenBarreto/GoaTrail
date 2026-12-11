import { useEffect, useState, type FormEvent } from "react";
import ComplaintImport from "./ComplaintImport";
import { httpsCallable } from "firebase/functions";
import { functions } from "./firebaseClient";
import { validateUploadedFile } from "./utils/fileValidation";

type ReferenceItem = {
  kind: string;
  value: string;
  provenance: string;
};

type Row = {
  id: string;
  owner?: string;
  visiting?: boolean;
  visitDue?: string;
  station?: string;
  routingDesk?: string;
  ezeroEligibleDemo?: boolean;
  caseId?: string;
  description?: string;
  status: string;
  eventType?: string;
  amount: number;
  held?: number;
  cashExit?: number;
  provisionalCredit?: number;
  restored?: number;
  ack?: string;
  ackProvenance?: string;
  authority?: string;
  identifier?: string;
  signalStrength?: string;
  campaign?: string;
  rejected?: string[];
  references?: ReferenceItem[];
  incompleteFields?: string[];
  competingClaims?: boolean;
  duplicateTransferOf?: string;
  coercionType?: string;
  bankLiabilityStatus?: string;
  transfer?: {
    bankName?: string;
    transactionRef?: string;
    paymentRail?: string;
    transactionTime?: string;
  } | null;
};

type Task = { caseId: string; kind: string; state: string; due: string };
type StationDigest = {
  incompleteCount: number;
  competingClaimCount: number;
  weakSignalCount: number;
  escalatedCount: number;
  incompleteAckIds: string[];
};
type ExceptionItem = {
  id: string;
  caseId: string;
  kind: string;
  status: string;
  reason: string;
  requestedBy: string;
};
type Workspace = {
  role: string;
  org?: string;
  rows: Row[];
  deadlines: Task[];
  exceptions?: ExceptionItem[];
  stationDigest?: StationDigest | null;
};

const call = httpsCallable<Record<string, unknown>, unknown>(
  functions,
  "workspace",
);
const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    value / 100,
  );

const copy: Record<
  "English" | "हिन्दी" | "मराठी" | "कोंकणी",
  { title: string; statuses: Record<string, string> }
> = {
  English: {
    title: "Your cases",
    statuses: {
      Reported: "Reported",
      "Bank review": "Under review (Bank review)",
      "Investigation opened": "Under review (Investigation opened)",
      "Bank risk signal": "Under review (Bank risk signal)",
      "Funds held": "Funds held",
      "Provisional bank credit": "Provisional bank credit",
      "Interim custody": "Interim custody",
      "Restoration recorded": "Funds restored",
      "Lien released": "Lien released",
    },
  },
  हिन्दी: {
    title: "आपके मामले",
    statuses: {
      Reported: "शिकायत दर्ज",
      "Bank review": "समीक्षाधीन (बैंक समीक्षा)",
      "Investigation opened": "समीक्षाधीन (जांच शुरू)",
      "Bank risk signal": "समीक्षाधीन (बैंक जोखिम संकेत)",
      "Funds held": "राशि रोकी गई",
      "Provisional bank credit": "अस्थायी बैंक क्रेडिट",
      "Interim custody": "अंतरिम अभिरक्षा",
      "Restoration recorded": "राशि वापस की गई",
      "Lien released": "लियन हटाया गया",
    },
  },
  मराठी: {
    title: "तुमची प्रकरणे",
    statuses: {
      Reported: "तक्रार नोंदली",
      "Bank review": "तपासणी सुरू (बँक तपासणी)",
      "Investigation opened": "तपासणी सुरू (तपास सुरू)",
      "Bank risk signal": "तपासणी सुरू (बँक जोखीम सूचना)",
      "Funds held": "रक्कम रोखली",
      "Provisional bank credit": "तात्पुरते बँक क्रेडिट",
      "Interim custody": "अंतरिम ताबा",
      "Restoration recorded": "रक्कम परत केली",
      "Lien released": "लियन मुक्त केले",
    },
  },
  कोंकणी: {
    title: "तुमचीं प्रकरणां",
    statuses: {
      Reported: "कागाळ नोंद जाली",
      "Bank review": "तपासणी सुरू (बँकेची तपासणी)",
      "Investigation opened": "तपासणी सुरू (चवकशी सुरू)",
      "Bank risk signal": "तपासणी सुरू (बँक धोको संकेत)",
      "Funds held": "रक्कम आडयली",
      "Provisional bank credit": "तात्पुरतें बँक क्रेडिट",
      "Interim custody": "अंतरिम ताबो",
      "Restoration recorded": "रक्कम परत दिली",
      "Lien released": "लियन सोडलें",
    },
  },
};

export default function CaseWorkspace() {
  const [data, setData] = useState<Workspace>({
    role: "",
    rows: [],
    deadlines: [],
  });
  const [selected, select] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState<keyof typeof copy>("English");
  const [download, setDownload] = useState("");
  const [action, setAction] = useState("create");
  const [outcome, setOutcome] = useState("Held");
  const [token, setToken] = useState(() => crypto.randomUUID());

  async function refresh() {
    const result = (await call({ action: "list" })).data as Workspace;
    setData(result);
  }

  useEffect(() => {
    refresh().catch(() => setMessage("Could not load workspace."));
  }, []);

  const role = data.role;
  const bank = role === "bank";
  const officer = role === "investigator";
  const supervisor = role === "supervisor";

  const campaigns = new Map<string, Row[]>();
  for (const row of data.rows) {
    if (row.identifier && row.signalStrength === "corroborated") {
      campaigns.set(row.identifier, [
        ...(campaigns.get(row.identifier) || []),
        row,
      ]);
    }
  }

  const choices = bank
    ? [
        "bankInfo",
        "bankResponse",
        "acknowledgeEvidenceTask",
        "grievance",
        "riskAlert",
        "configureBankPolicy",
        "bankRiskReview",
        "bankRiskGrievance",
        "payerBankComplaint",
        "requestException",
        "approveException",
      ]
    : officer
      ? [
          "history",
          "recovery",
          "refer",
          "seizure106",
          "addReference",
          "confirmIdentifier",
          "link",
          "rejectLink",
          "linkGroup",
          "excludeCampaign",
          "undoCampaign",
          "room",
          "registerFIR",
          "reassign",
          "milestone",
          "completeTask",
          "update",
          "evidence",
          "certificate",
          "requestException",
        ]
      : supervisor
        ? [
            "room",
            "history",
            "recovery",
            "evidence",
            "restore",
            "reassign",
            "addReference",
            "excludeCampaign",
            "undoCampaign",
            "completeTask",
            "certificate",
            "requestException",
            "approveException",
          ]
        : [
            "create",
            "addReference",
            "payerBankComplaint",
            "flagSuspicious",
            "statement",
            "recovery",
            "history",
            "evidence",
            "certificate",
          ];

  const active = choices.includes(action) ? action : choices[0];

  const labels: Record<string, string> = {
    registerFIR: "Record FIR reference",
    bankInfo: "Acknowledge and submit verification",
    room: "Prepare campaign room",
    riskAlert: "Report independent bank risk signal",
    configureBankPolicy: "Configure bank RBI amendment policy",
    bankRiskReview: "Record RBI Nov 2026 bank risk review",
    bankRiskGrievance: "Record bank risk review grievance",
    grievance: "File hold grievance",
    acknowledgeEvidenceTask: "Acknowledge ATM CCTV/journal task",
    rejectLink: "Reject suggested link",
    linkGroup: "Confirm reviewed group",
    excludeCampaign: "Exclude case from campaign",
    undoCampaign: "Undo entire campaign grouping",
    confirmIdentifier: "Confirm corroborated identifier",
    seizure106: "Record BNSS §106 seizure & magistrate task",
    addReference: "Add NCRP / bank / official reference",
    reassign: "Reassign demo routing desk",
    flagSuspicious: "Flag suspicious refund contact",
    payerBankComplaint: "Record payer bank complaint / credit",
    requestException: "Request dual-control exception",
    approveException: "Approve dual-control exception",
    statement: "Supplementary statement",
    recovery: "Recovery checklist",
    create: "File complaint",
    history: "Case timeline",
    refer: "Send bank request",
    link: "Confirm campaign link",
    milestone: "Start deadline",
    completeTask: "Complete task",
    update: "Publish victim update",
    evidence: "Upload evidence",
    certificate: "Verify evidence and draft certificate",
    restore: "Record authorized restoration / release",
    bankResponse: "Record bank response",
  };

  function parseRupeesToPaise(value: string) {
    if (!/^\d+(\.\d{1,2})?$/.test(value)) {
      throw Error("Enter rupees with up to two decimal places.");
    }
    const [whole, part = ""] = value.split(".");
    return Number(whole + part.padEnd(2, "0"));
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    const row = data.rows.find((r) => r.id === selected);
    const p: Record<string, unknown> = {
      action: active,
      id: row?.caseId || selected,
      token,
    };
    for (const [k, v] of fields.entries()) if (typeof v === "string") p[k] = v;

    try {
      if (fields.has("amount") && String(fields.get("amount")).trim() !== "") {
        p.amount = parseRupeesToPaise(String(fields.get("amount")).trim());
      }
      if (
        fields.has("provisionalCreditRupees") &&
        String(fields.get("provisionalCreditRupees")).trim() !== ""
      ) {
        p.provisionalCreditPaise = parseRupeesToPaise(
          String(fields.get("provisionalCreditRupees")).trim(),
        );
      }
      if (
        fields.has("smallValueCompensationRupees") &&
        String(fields.get("smallValueCompensationRupees")).trim() !== ""
      ) {
        p.smallValueCompensationPaise = parseRupeesToPaise(
          String(fields.get("smallValueCompensationRupees")).trim(),
        );
      }
      if (active === "configureBankPolicy") {
        p.coverageConfirmed = fields.get("coverageConfirmed") === "on";
      }
      if (active === "requestException") {
        p.bankReverified = fields.get("bankReverified") === "on";
      }
      if (active === "restore") {
        p.destinationChanged = fields.get("destinationChanged") === "on";
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Invalid amount.");
      return;
    }

    setBusy(true);
    setDownload("");
    try {
      if (bank) p.request = selected;
      if (active === "linkGroup") p.members = fields.getAll("members");
      if (
        active === "evidence" ||
        (bank && (fields.get("file") as File)?.size)
      ) {
        const file = fields.get("file") as File;
        const checkRes = await validateUploadedFile(file, {
          allowed: ["pdf", "png", "jpeg", "txt"],
          maxBytes: 500_000,
        });
        if (!checkRes.valid) {
          throw Error(checkRes.error || "Unsupported or invalid file.");
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (const byte of bytes) binary += String.fromCharCode(byte);
        p.content = btoa(binary);
        p.name = file.name;
      }
      const result = (await call(p)).data;
      setToken(crypto.randomUUID());
      const output = JSON.stringify(result, null, 2);
      setMessage(output);
      if (active === "certificate" || active === "recovery")
        setDownload(output);
      await refresh();
      form.reset();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  const input = (name: string, label: string, required = true) => (
    <label>
      {label}
      <input
        className="block border p-2 w-full"
        name={name}
        required={required}
      />
    </label>
  );

  const noSelectionNeeded = [
    "create",
    "riskAlert",
    "configureBankPolicy",
    "bankRiskReview",
    "bankRiskGrievance",
  ].includes(active);

  return (
    <section className="space-y-4">
      <label>
        Tracker language{" "}
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as keyof typeof copy)}
        >
          {Object.keys(copy).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>

      {officer && (
        <button
          type="button"
          className="border px-2 py-1 mr-2"
          onClick={async () => {
            try {
              setMessage(
                JSON.stringify(
                  (await httpsCallable(functions, "fixtureExtraction")({}))
                    .data,
                  null,
                  2,
                ),
              );
            } catch {
              setMessage("Fixture extraction unavailable.");
            }
          }}
        >
          Check synthetic extraction fixture
        </button>
      )}

      {(officer || supervisor) && (
        <button
          type="button"
          className="border px-2 py-1"
          onClick={async () => {
            try {
              setMessage(
                JSON.stringify(
                  (await call({ action: "operationalMetrics" })).data,
                  null,
                  2,
                ),
              );
            } catch {
              setMessage("Operational metrics unavailable.");
            }
          }}
        >
          View operational metrics
        </button>
      )}

      {officer && (
        <ComplaintImport
          save={async (entry) => {
            await call({
              ...entry,
              action: "import",
              amount: parseRupeesToPaise(entry.amount),
            });
            await refresh();
          }}
        />
      )}

      {(officer || supervisor) && data.stationDigest && (
        <article className="border p-3 rounded space-y-1">
          <strong>Station Digest (demo)</strong>
          <p className="text-sm">
            Incomplete reports: {data.stationDigest.incompleteCount} · Competing
            claims: {data.stationDigest.competingClaimCount} · Weak signals:{" "}
            {data.stationDigest.weakSignalCount} · Escalated overdue items:{" "}
            {data.stationDigest.escalatedCount}
          </p>
        </article>
      )}

      {(officer || supervisor) &&
        [...campaigns]
          .filter(([, rows]) => rows.length > 1)
          .map(([identifier, rows]) => {
            const confirmed = rows.filter((r) => r.campaign);
            const distinctVictims = new Set(
              rows.map((r) => r.owner || r.id),
            ).size;
            const dedupLoss = confirmed
              .filter((r) => !r.duplicateTransferOf)
              .reduce((total, r) => total + r.amount, 0);
            const totalHeld = rows.reduce((t, r) => t + (r.held || 0), 0);
            return (
              <article className="border p-3" key={identifier}>
                <strong>Campaign review · {identifier}</strong>
                <p>
                  {rows.length} reports · {distinctVictims} distinct victims ·{" "}
                  {confirmed.length} confirmed · {money(dedupLoss)} deduplicated
                  losses · {money(totalHeld)} bank-confirmed held
                </p>
                {dedupLoss >= 50000000 && (
                  <p>High priority · demo campaign threshold (≥ ₹5 lakh)</p>
                )}
                <button
                  type="button"
                  className="border px-2 py-1 mt-1"
                  onClick={() => select(rows[0].id)}
                >
                  Review group
                </button>
              </article>
            );
          })}

      <h2 className="font-semibold text-lg">{copy[lang].title}</h2>
      <button
        type="button"
        className="border px-2 py-1"
        onClick={() => refresh().catch(() => setMessage("Refresh failed."))}
      >
        Refresh
      </button>

      {data.rows.map((r) => (
        <article key={r.id} className="border p-3 break-words space-y-1">
          <strong>{r.ack || r.id}</strong>{" "}
          {r.ackProvenance && (
            <span className="text-xs border px-1">
              {r.ackProvenance} · not an official NCRP/FIR filing
            </span>
          )}
          <p>{r.description || r.authority}</p>
          <p>
            {copy[lang].statuses[r.status] || r.status} · {money(r.amount)}
          </p>
          {r.held !== undefined && (
            <p className="text-sm">
              Held {money(r.held)} · Cash exit {money(r.cashExit || 0)} ·
              Provisional credit {money(r.provisionalCredit || 0)} · Restored{" "}
              {money(r.restored || 0)}
            </p>
          )}
          {r.routingDesk && (
            <p className="text-xs">
              Demo routing: {r.routingDesk}
              {r.ezeroEligibleDemo ? " · e-Zero FIR demo candidate" : ""}
            </p>
          )}
          {r.competingClaims && (
            <p className="text-xs font-medium">
              Competing claim flagged for officer review
            </p>
          )}
          {r.incompleteFields && r.incompleteFields.length > 0 && (
            <p className="text-xs">
              Missing optional details: {r.incompleteFields.join(", ")}
            </p>
          )}
          {r.references && r.references.length > 0 && (
            <p className="text-xs">
              Official refs:{" "}
              {r.references
                .map((ref) => `${ref.kind} ${ref.value} [${ref.provenance}]`)
                .join(" · ")}
            </p>
          )}
          {r.visiting && (
            <p>
              Visiting Goa · assigned station: {r.station}. Add a statement if
              you need remote follow-up.
            </p>
          )}
          {r.visitDue && (
            <p>
              Station visit due{" "}
              {new Date(r.visitDue).toLocaleDateString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}
            </p>
          )}
          {r.identifier && (
            <p className="text-xs">
              Reported identifier · {r.identifier} ({r.signalStrength || "weak"})
            </p>
          )}
          {r.campaign && (
            <p className="text-xs">
              Confirmed campaign · {r.campaign.slice(0, 12)}
            </p>
          )}
          <button
            type="button"
            className="border px-2 py-1"
            onClick={() => select(r.id)}
          >
            {selected === r.id ? "Selected" : "Select"}
          </button>
        </article>
      ))}

      {data.deadlines
        .filter((t) => t.state !== "complete")
        .map((t) => (
          <p key={t.caseId + t.kind}>
            {t.kind} · {t.state} ·{" "}
            {new Date(t.due).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST{" "}
            <button
              type="button"
              className="border px-1"
              onClick={() => select(t.caseId)}
            >
              Select case
            </button>
          </p>
        ))}

      {data.exceptions && data.exceptions.length > 0 && (
        <div className="border p-2 text-xs space-y-1">
          <strong>Pending / recorded dual-control exceptions:</strong>
          {data.exceptions.map((ex) => (
            <p key={ex.id}>
              {ex.id.slice(0, 12)}… · {ex.kind} · {ex.status} · {ex.reason} (full
              ID: {ex.id})
            </p>
          ))}
        </div>
      )}

      {role && (
        <form onSubmit={submit} className="grid gap-3 border p-4 rounded">
          <select
            aria-label="Action"
            value={active}
            onChange={(e) => setAction(e.target.value)}
          >
            {choices.map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>

          {active === "riskAlert" &&
            input("description", "Bank assessment summary")}

          {active === "configureBankPolicy" && (
            <>
              {input("effectiveDate", "Effective date (YYYY-MM-DD, default 2027-07-01)")}
              <label>
                <input type="checkbox" name="coverageConfirmed" /> Participating
                bank confirms RBI Nov 2026 debit-hold coverage
              </label>
            </>
          )}

          {active === "bankRiskReview" && (
            <>
              {input("accountRef", "Account / alert reference")}
              {input("approvalRef", "Internal bank approval reference")}
              {input("accountHolderNotice", "Account-holder notice summary")}
              {input("explanation", "Explanation provided to account holder")}
              {input("eddSummary", "Enhanced due diligence summary")}
              {input("reviewDate", "Next review date (YYYY-MM-DD)")}
            </>
          )}

          {active === "bankRiskGrievance" &&
            input("reviewId", "Bank risk review ID")}

          {active === "create" && (
            <>
              <label>
                Complaint details
                <textarea
                  name="description"
                  className="block border w-full"
                  maxLength={4000}
                  required
                />
              </label>
              <label>
                <input type="checkbox" name="visiting" /> Visiting Goa · record
                out-of-state follow-up needs in your statement
              </label>
              {input("identifier", "Payee identifier (UPI / phone / URL, optional)", false)}
              {input("bankName", "Payer bank name (optional)", false)}
              {input("transactionRef", "Transaction reference / UTR (optional)", false)}
              {input("paymentRail", "Payment rail e.g. UPI/IMPS (optional)", false)}
              {input("transactionTime", "Transaction time (optional)", false)}
              {input("ncrpAck", "NCRP acknowledgement (optional)", false)}
              {input("bankComplaintRef", "Bank complaint ref (optional)", false)}
            </>
          )}

          {["create", "refer", "bankResponse", "riskAlert"].includes(active) &&
            input("amount", "Amount in rupees")}

          {active === "addReference" && (
            <label>
              Reference type
              <select name="kind" className="block border p-2 w-full">
                <option value="NCRP acknowledgement">NCRP acknowledgement</option>
                <option value="Bank complaint reference">Bank complaint reference</option>
                <option value="FIR reference">FIR reference</option>
                <option value="Court order">Court order</option>
              </select>
            </label>
          )}

          {active === "confirmIdentifier" &&
            input("identifier", "Confirmed UPI / phone / URL / acct identifier")}

          {active === "payerBankComplaint" && (
            <>
              <label>
                Payment circumstance
                <select name="coercionType" className="block border p-2 w-full">
                  <option value="made_payment">Victim made payment (deception)</option>
                  <option value="credentials_used">Unauthorized credentials used</option>
                  <option value="coercion">Acted under coercion</option>
                </select>
              </label>
              {input("transactionDate", "Transaction date (YYYY-MM-DD)", false)}
              {bank && (
                <>
                  {input("liabilityStatus", "Bank liability classification", false)}
                  {input("provisionalCreditRupees", "Provisional credit (INR, optional)", false)}
                  {input("smallValueCompensationRupees", "June 2026 small-value compensation (INR, >= 2027-01-01)", false)}
                </>
              )}
            </>
          )}

          {active === "refer" && input("bank", "Bank organization ID")}

          {active === "bankInfo" && (
            <>
              {input("transaction", "Verified transaction reference")}
              <select aria-label="KYC result" name="kyc">
                {["Matched", "Mismatch", "More information required"].map(
                  (k) => (
                    <option key={k}>{k}</option>
                  ),
                )}
              </select>
            </>
          )}

          {active === "acknowledgeEvidenceTask" &&
            input("retentionDeadline", "Custodian retention deadline (YYYY-MM-DD)")}

          {active === "bankResponse" && (
            <select
              aria-label="Outcome"
              name="outcome"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
            >
              {[
                "Held",
                "Forwarded",
                "ATM withdrawal",
                "Unavailable",
                "Unresolved",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}

          {active === "bankResponse" && outcome === "Forwarded" && (
            <>
              {input("nextBank", "Next bank organization")}
              {input("onwardReference", "Onward transfer reference")}
            </>
          )}

          {active === "bankResponse" && outcome === "ATM withdrawal" && (
            <>
              {input("terminal", "ATM terminal ID")}
              {input("location", "ATM location")}
              {input("withdrawal", "Withdrawal reference")}
              {input("dispensedAt", "Dispensed at including time zone")}
            </>
          )}

          {active === "requestException" && (
            <>
              <label>
                Exception type
                <select name="kind" className="block border p-2 w-full">
                  <option value="payout_destination_change">
                    Payout destination change
                  </option>
                  <option value="full_account_restriction">
                    Full account restriction
                  </option>
                  <option value="manual_restoration_override">
                    Manual restoration override
                  </option>
                </select>
              </label>
              <label>
                <input type="checkbox" name="bankReverified" /> Bank
                re-verified payout destination
              </label>
            </>
          )}

          {active === "approveException" &&
            input("exceptionId", "Exception ID to approve (second person)")}

          {active === "restore" && (
            <>
              <label>
                Completion event type
                <select
                  name="restorationType"
                  className="block border p-2 w-full"
                >
                  <option value="final_restoration">Final restoration</option>
                  <option value="interim_custody">Interim custody</option>
                  <option value="lien_release">Lien release</option>
                </select>
              </label>
              {input("request", "Confirmed hold request ID")}
              {input("proof", "Uploaded authorization SHA-256")}
              <label>
                <input type="checkbox" name="destinationChanged" /> Payout
                destination changed (requires approved dual-control exception)
              </label>
              {input("exceptionId", "Approved exception ID (if required)", false)}
            </>
          )}

          {active === "linkGroup" &&
            data.rows
              .filter(
                (r) =>
                  r.id !== selected &&
                  r.identifier &&
                  r.signalStrength === "corroborated" &&
                  r.identifier ===
                    data.rows.find((v) => v.id === selected)?.identifier &&
                  !r.rejected?.includes(selected),
              )
              .map((r) => (
                <label key={r.id}>
                  <input type="checkbox" name="members" value={r.id} /> {r.ack}
                </label>
              ))}

          {["link", "rejectLink"].includes(active) && (
            <select name="other" aria-label="Matching complaint" required>
              {data.rows
                .filter(
                  (r) =>
                    r.id !== selected &&
                    r.identifier &&
                    r.signalStrength === "corroborated" &&
                    r.identifier ===
                      data.rows.find((v) => v.id === selected)?.identifier,
                )
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.ack}
                  </option>
                ))}
            </select>
          )}

          {active === "milestone" && (
            <select name="kind" aria-label="Milestone">
              {[
                "e-Zero FIR",
                "Investigation opened",
                "Seizure report",
                "Bank grievance",
                "Contested hold review",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}

          {active === "completeTask" && (
            <select name="kind" required aria-label="Task">
              {data.deadlines
                .filter((t) => t.caseId === selected && t.state !== "complete")
                .map((t) => (
                  <option key={t.kind}>{t.kind}</option>
                ))}
            </select>
          )}

          {[
            "bankInfo",
            "riskAlert",
            "bankRiskGrievance",
            "grievance",
            "acknowledgeEvidenceTask",
            "refer",
            "seizure106",
            "addReference",
            "reassign",
            "flagSuspicious",
            "payerBankComplaint",
            "requestException",
            "approveException",
            "bankResponse",
            "link",
            "rejectLink",
            "linkGroup",
            "excludeCampaign",
            "undoCampaign",
            "milestone",
            "completeTask",
            "update",
            "restore",
            "statement",
            "registerFIR",
          ].includes(active) &&
            input("note", "Reason, reference, update or authorization note")}

          {active === "certificate" &&
            input("evidence", "Evidence SHA-256 from upload receipt")}

          {(active === "evidence" || active === "bankResponse") && (
            <input
              type="file"
              name="file"
              accept=".pdf,.jpg,.jpeg,.png,.txt"
              required={active === "evidence"}
            />
          )}

          <button
            className="border p-2"
            disabled={busy || (!noSelectionNeeded && !selected)}
          >
            {labels[active]}
          </button>
        </form>
      )}

      <pre className="whitespace-pre-wrap break-all" role="status">
        {message}
      </pre>
      {download && (
        <a
          href={"data:text/plain;charset=utf-8," + encodeURIComponent(download)}
          download="goatrail-case-document.txt"
        >
          Download case document
        </a>
      )}
    </section>
  );
}
