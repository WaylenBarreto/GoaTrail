import neo4j from "neo4j-driver";

let cachedDriver = null;

function getDriver() {
  const uri = process.env.NEO4J_URI?.trim();
  const user = process.env.NEO4J_USERNAME?.trim();
  const password = process.env.NEO4J_PASSWORD?.trim();
  if (!uri || !user || !password) return null;
  if (!cachedDriver) {
    cachedDriver = neo4j.driver(uri, neo4j.auth.basic(user, password));
  }
  return cachedDriver;
}

export function isNeo4jConfigured() {
  return Boolean(
    process.env.NEO4J_URI?.trim() &&
      process.env.NEO4J_USERNAME?.trim() &&
      process.env.NEO4J_PASSWORD?.trim(),
  );
}

function toNum(v) {
  if (neo4j.isInt(v)) return v.toNumber();
  return typeof v === "number" ? v : Number(v || 0);
}

export async function syncComplaintToNeo4j(complaint) {
  const driver = getDriver();
  if (!driver || !complaint?.id) return { synced: false, reason: "neo4j_unconfigured" };

  const session = driver.session();
  try {
    const hopBankMatch = String(complaint.outboundHop || "").match(
      /\b(HDFC|SBI|ICICI|Axis|Kotak|Yes|PNB|Canara|IndusInd)\b/i,
    );
    const hopBank = hopBankMatch ? hopBankMatch[1].toUpperCase() + " Bank" : "";

    await session.executeWrite(async (tx) => {
      await tx.run(
        `
        MERGE (c:Case {id: $id})
        SET c.title = $title,
            c.fraudType = $fraudType,
            c.priority = $priority,
            c.reportedAmount = $reportedAmount,
            c.frozenAmount = $frozenAmount,
            c.recoveredAmount = $recoveredAmount,
            c.statusLabel = $statusLabel,
            c.station = $station,
            c.updatedAt = datetime()

        MERGE (v:Victim {key: $victimKey})
        SET v.name = $victimName,
            v.location = $location
        MERGE (v)-[:FILED]->(c)

        MERGE (t:Transaction {utr: $utr})
        SET t.amount = $reportedAmount,
            t.channel = $channel
        MERGE (c)-[:REPORTED_TRANSFER]->(t)

        MERGE (b:Bank {name: $bankName})
        SET b.short = $bankShort
        MERGE (t)-[:VIA_BANK]->(b)

        FOREACH (_ IN CASE WHEN $identifier <> "" THEN [1] ELSE [] END |
          MERGE (i:Identifier {value: $identifier})
          SET i.kind = $identifierKind
          MERGE (t)-[:TO_IDENTIFIER]->(i)
        )

        FOREACH (_ IN CASE WHEN $hopBank <> "" AND $hopBank <> $bankName THEN [1] ELSE [] END |
          MERGE (hb:Bank {name: $hopBank})
          MERGE (b)-[:ONWARD_HOP]->(hb)
          MERGE (t)-[:OUTBOUND_TO]->(hb)
        )
        `,
        {
          id: complaint.id,
          title: complaint.title || "",
          fraudType: complaint.fraudType || "",
          priority: complaint.priority || "Medium",
          reportedAmount: neo4j.int(Math.round(complaint.reportedAmount || 0)),
          frozenAmount: neo4j.int(Math.round(complaint.frozenAmount || 0)),
          recoveredAmount: neo4j.int(Math.round(complaint.recoveredAmount || 0)),
          statusLabel: complaint.statusLabel || "",
          station: complaint.assignedStation || "Panaji Cyber Crime Police Station",
          victimKey: `${complaint.victimName || "Victim"}::${complaint.location || "Goa"}`.toLowerCase(),
          victimName: complaint.victimName || "Victim",
          location: complaint.location || "Goa",
          utr: complaint.utrReference || `UTR-${complaint.id}`,
          channel: complaint.inboundChannel || "UPI",
          bankName: complaint.bankName || "Unspecified Bank",
          bankShort: complaint.bankShort || complaint.bankName || "Bank",
          identifier: String(complaint.suspectIdentifier || "").trim().toLowerCase(),
          identifierKind: String(complaint.suspectIdentifier || "").includes("@")
            ? "UPI Handle"
            : /^[6-9]\d{9}$/.test(String(complaint.suspectIdentifier || "").trim())
              ? "Phone Number"
              : "Account / Alias",
          hopBank,
        },
      );
    });
    return { synced: true };
  } finally {
    await session.close();
  }
}

export async function syncEvidenceToNeo4j(caseId, evidenceItem, extractedIdentifiers = []) {
  const driver = getDriver();
  if (!driver || !caseId || !evidenceItem?.sha256) {
    return { synced: false, reason: "neo4j_unconfigured" };
  }
  const session = driver.session();
  try {
    await session.executeWrite(async (tx) => {
      await tx.run(
        `
        MERGE (c:Case {id: $caseId})
        MERGE (d:Document {sha256: $sha256})
        SET d.fileName = $fileName,
            d.category = $category,
            d.ocrMethod = $ocrMethod,
            d.caseId = $caseId,
            d.uploadedAt = $uploadedAt
        MERGE (c)-[:HAS_EVIDENCE]->(d)

        WITH d
        UNWIND $identifiers AS ident
        MERGE (i:Identifier {value: ident})
        SET i.kind = CASE WHEN ident CONTAINS '@' THEN 'UPI Handle' ELSE 'Extracted Signal' END
        MERGE (d)-[:MENTIONS_IDENTIFIER]->(i)
        `,
        {
          caseId,
          sha256: evidenceItem.sha256,
          fileName: evidenceItem.fileName || "evidence",
          category: evidenceItem.category || "Document",
          ocrMethod: evidenceItem.ocrMethod || "metadata",
          uploadedAt: evidenceItem.uploadedAt || "",
          identifiers: extractedIdentifiers.map((x) => String(x).toLowerCase()),
        },
      );
    });
    return { synced: true };
  } finally {
    await session.close();
  }
}

export async function getFraudGraphFromNeo4j(caseId = "") {
  const driver = getDriver();
  if (!driver) {
    return {
      connected: false,
      nodes: [],
      edges: [],
      clusters: [],
      stats: { nodeCount: 0, edgeCount: 0 },
    };
  }

  const session = driver.session();
  try {
    const graphResult = await session.executeRead(async (tx) => {
      const cypher = caseId
        ? `
          MATCH (c:Case {id: $caseId})
          OPTIONAL MATCH (v:Victim)-[r1:FILED]->(c)
          OPTIONAL MATCH (c)-[r2:REPORTED_TRANSFER]->(t:Transaction)
          OPTIONAL MATCH (t)-[r3:VIA_BANK]->(b:Bank)
          OPTIONAL MATCH (t)-[r4:TO_IDENTIFIER]->(i:Identifier)
          OPTIONAL MATCH (b)-[r5:ONWARD_HOP]->(hb:Bank)
          OPTIONAL MATCH (c)-[r6:HAS_EVIDENCE]->(d:Document)
          OPTIONAL MATCH (d)-[r7:MENTIONS_IDENTIFIER]->(di:Identifier)
          RETURN c, v, t, b, i, hb, d, di
          LIMIT 100
        `
        : `
          MATCH (c:Case)
          OPTIONAL MATCH (v:Victim)-[:FILED]->(c)
          OPTIONAL MATCH (c)-[:REPORTED_TRANSFER]->(t:Transaction)
          OPTIONAL MATCH (t)-[:VIA_BANK]->(b:Bank)
          OPTIONAL MATCH (t)-[:TO_IDENTIFIER]->(i:Identifier)
          OPTIONAL MATCH (b)-[:ONWARD_HOP]->(hb:Bank)
          OPTIONAL MATCH (c)-[:HAS_EVIDENCE]->(d:Document)
          OPTIONAL MATCH (d)-[r7:MENTIONS_IDENTIFIER]->(di:Identifier)
          RETURN c, v, t, b, i, hb, d, di
          LIMIT 120
        `;
      return await tx.run(cypher, { caseId });
    });

    const clusterResult = await session.executeRead(async (tx) => {
      return await tx.run(
        `
        MATCH (c:Case)-[:REPORTED_TRANSFER]->(t:Transaction)-[:TO_IDENTIFIER]->(i:Identifier)
        OPTIONAL MATCH (t)-[:VIA_BANK]->(b:Bank)
        WITH i, collect(DISTINCT c.id) AS caseIds, sum(DISTINCT c.reportedAmount) AS exposure,
             head(collect(DISTINCT b.name)) AS primaryBank,
             head(collect(DISTINCT c.station)) AS stationLead
        RETURN i.value AS identifier, i.kind AS kind, caseIds, exposure, primaryBank, stationLead
        ORDER BY exposure DESC
        LIMIT 20
        `,
      );
    });

    const nodeMap = new Map();
    const edgeMap = new Map();

    const addNode = (id, label, type, meta = {}) => {
      if (!id || nodeMap.has(id)) return;
      nodeMap.set(id, { id, label, type, meta });
    };
    const addEdge = (source, target, type) => {
      if (!source || !target) return;
      const eid = `${source}->${type}->${target}`;
      if (!edgeMap.has(eid)) edgeMap.set(eid, { id: eid, source, target, type });
    };

    for (const rec of graphResult.records) {
      const c = rec.get("c")?.properties;
      const v = rec.get("v")?.properties;
      const t = rec.get("t")?.properties;
      const b = rec.get("b")?.properties;
      const i = rec.get("i")?.properties;
      const hb = rec.get("hb")?.properties;
      const d = rec.get("d")?.properties;
      const di = rec.get("di")?.properties;

      const cId = c ? `case:${c.id}` : "";
      if (c) {
        addNode(cId, c.id, "Case", {
          fraudType: c.fraudType,
          priority: c.priority,
          reportedAmount: toNum(c.reportedAmount),
          frozenAmount: toNum(c.frozenAmount),
        });
      }
      if (v) {
        const vId = `victim:${v.key}`;
        addNode(vId, v.name, "Victim", { location: v.location });
        addEdge(vId, cId, "FILED");
      }
      const tId = t ? `txn:${t.utr}` : "";
      if (t) {
        addNode(tId, t.utr, "Transaction", { amount: toNum(t.amount) });
        addEdge(cId, tId, "REPORTED_TRANSFER");
      }
      const bId = b ? `bank:${b.name}` : "";
      if (b) {
        addNode(bId, b.name, "Bank", { short: b.short });
        if (tId) addEdge(tId, bId, "VIA_BANK");
      }
      if (i) {
        const iId = `ident:${i.value}`;
        addNode(iId, i.value, "Identifier", { kind: i.kind });
        if (tId) addEdge(tId, iId, "TO_IDENTIFIER");
      }
      if (hb) {
        const hbId = `bank:${hb.name}`;
        addNode(hbId, hb.name, "Bank", { short: hb.name });
        if (bId) addEdge(bId, hbId, "ONWARD_HOP");
      }
      const dId = d ? `doc:${d.sha256}` : "";
      if (d) {
        addNode(dId, d.fileName, "Document", {
          sha256: d.sha256,
          category: d.category,
        });
        addEdge(cId, dId, "HAS_EVIDENCE");
      }
      if (di) {
        const diId = `ident:${di.value}`;
        addNode(diId, di.value, "Identifier", { kind: di.kind });
        if (dId) addEdge(dId, diId, "MENTIONS_IDENTIFIER");
      }
    }

    const clusters = clusterResult.records.map((r, idx) => ({
      id: `NEO4J-${String(idx + 1).padStart(2, "0")}`,
      identifier: r.get("identifier"),
      identifierType: r.get("kind") || "Identifier",
      linkedCaseIds: r.get("caseIds") || [],
      totalExposure: toNum(r.get("exposure")),
      primaryBank: r.get("primaryBank") || "Bank",
      stationLead: r.get("stationLead") || "Panaji Cyber Cell",
    }));

    const nodes = [...nodeMap.values()];
    const edges = [...edgeMap.values()];
    const campaigns = await detectCampaignPatternsInSession(session, nodeMap, edgeMap);

    return {
      connected: true,
      nodes,
      edges,
      clusters,
      campaigns,
      stats: { nodeCount: nodes.length, edgeCount: edges.length, campaignCount: campaigns.length },
    };
  } finally {
    await session.close();
  }
}

async function detectCampaignPatternsInSession(session, nodeMap, edgeMap) {
  const campaigns = [];
  const allNodes = [...nodeMap.values()];
  const allEdges = [...edgeMap.values()];

  // 1. Detect Shared Mule Identifier Campaigns via Cypher
  const identRes = await session.executeRead((tx) =>
    tx.run(`
      MATCH (c:Case)-[:REPORTED_TRANSFER]->(t:Transaction)-[:TO_IDENTIFIER]->(i:Identifier)
      OPTIONAL MATCH (v:Victim)-[:FILED]->(c)
      OPTIONAL MATCH (t)-[:VIA_BANK]->(b:Bank)
      OPTIONAL MATCH (b)-[:ONWARD_HOP]->(hb:Bank)
      OPTIONAL MATCH (c)-[:HAS_EVIDENCE]->(d:Document)
      RETURN i.value AS identifier,
             i.kind AS kind,
             collect(DISTINCT c.id) AS caseIds,
             collect(DISTINCT c.fraudType) AS fraudTypes,
             collect(DISTINCT v.key) AS victimKeys,
             collect(DISTINCT t.utr) AS utrs,
             collect(DISTINCT b.name) AS banks,
             collect(DISTINCT hb.name) AS hopBanks,
             collect(DISTINCT d.sha256) AS docHashes,
             sum(DISTINCT c.reportedAmount) AS totalExposure,
             sum(DISTINCT c.frozenAmount) AS frozenAmount
      ORDER BY totalExposure DESC
    `),
  );

  identRes.records.forEach((rec, idx) => {
    const identifier = rec.get("identifier");
    const kind = rec.get("kind") || "Identifier";
    const caseIds = (rec.get("caseIds") || []).filter(Boolean);
    const fraudTypes = (rec.get("fraudTypes") || []).filter(Boolean);
    const victimKeys = (rec.get("victimKeys") || []).filter(Boolean);
    const utrs = (rec.get("utrs") || []).filter(Boolean);
    const banks = (rec.get("banks") || []).filter(Boolean);
    const hopBanks = (rec.get("hopBanks") || []).filter(Boolean);
    const docHashes = (rec.get("docHashes") || []).filter(Boolean);
    const totalExposure = toNum(rec.get("totalExposure"));
    const frozenAmount = toNum(rec.get("frozenAmount"));

    const bankChain = [...new Set([...banks, ...hopBanks])];
    const nodeIds = [
      `ident:${identifier}`,
      ...caseIds.map((id) => `case:${id}`),
      ...victimKeys.map((k) => `victim:${k}`),
      ...utrs.map((u) => `txn:${u}`),
      ...bankChain.map((b) => `bank:${b}`),
      ...docHashes.map((h) => `doc:${h}`),
    ].filter((nid) => nodeMap.has(nid));

    const nodeSet = new Set(nodeIds);
    const edgeIds = allEdges
      .filter((e) => nodeSet.has(e.source) && nodeSet.has(e.target))
      .map((e) => e.id);

    const isMultiCase = caseIds.length >= 2;
    const isMultiHop = hopBanks.length > 0;
    const patternType = isMultiCase
      ? "SHARED_MULE_HUB"
      : isMultiHop
        ? "MULTI_HOP_CASCADE"
        : "SINGLE_INCIDENT_LEAD";

    const patternLabel = isMultiCase
      ? "Shared Mule Beneficiary Ring"
      : isMultiHop
        ? "Multi-Hop Onward Sweep"
        : "Direct Beneficiary Lead";

    const confidenceScore = Math.min(
      99,
      62 + caseIds.length * 10 + bankChain.length * 4 + docHashes.length * 5,
    );

    campaigns.push({
      id: `CAMP-${String(idx + 1).padStart(2, "0")}`,
      title: isMultiCase
        ? `${identifier} Mule Syndicate`
        : `${fraudTypes[0] || "Fraud Trail"} · ${identifier}`,
      patternType,
      patternLabel,
      severity:
        caseIds.length >= 3 || totalExposure >= 150000
          ? "Critical"
          : isMultiCase || isMultiHop
            ? "High"
            : "Elevated",
      confidenceScore,
      totalExposure,
      frozenAmount,
      caseCount: caseIds.length,
      caseIds,
      victimCount: victimKeys.length,
      bankChain,
      sharedIdentifiers: [identifier],
      fraudTypes,
      nodeIds,
      edgeIds,
      summary: `${caseIds.length} complaint(s) from ${victimKeys.length} victim(s) linked via ${kind} ${identifier} across ${bankChain.join(" → ")}.`,
    });
  });

  // 2. Detect Circular / Deep Multi-Hop Bank Laundering Cascades across campaigns
  const hopRes = await session.executeRead((tx) =>
    tx.run(`
      MATCH path = (b1:Bank)-[:ONWARD_HOP*2..5]->(bn:Bank)
      WITH [n IN nodes(path) | n.name] AS chain, b1 = bn AS isCycle
      RETURN chain, isCycle
      ORDER BY size(chain) DESC, isCycle DESC
      LIMIT 5
    `),
  );

  if (hopRes.records.length > 0) {
    const topRec = hopRes.records[0];
    const chain = topRec.get("chain") || [];
    const isCycle = Boolean(topRec.get("isCycle"));
    const uniqueBanks = [...new Set(chain)];
    const bankNodeIds = uniqueBanks.map((b) => `bank:${b}`).filter((id) => nodeMap.has(id));

    // Collect all cases touching any bank in this laundering cascade
    const bankSet = new Set(bankNodeIds);
    const touchedTxnIds = new Set(
      allEdges
        .filter((e) => e.type === "VIA_BANK" && bankSet.has(e.target))
        .map((e) => e.source),
    );
    const touchedCaseIds = allNodes
      .filter((n) => n.type === "Case")
      .filter((cNode) =>
        allEdges.some(
          (e) =>
            e.type === "REPORTED_TRANSFER" &&
            e.source === cNode.id &&
            touchedTxnIds.has(e.target),
        ),
      )
      .map((cNode) => cNode.label);

    if (touchedCaseIds.length >= 2) {
      const relatedNodeIds = new Set([...bankNodeIds, ...touchedTxnIds, ...touchedCaseIds.map((id) => `case:${id}`)]);
      allEdges.forEach((e) => {
        if (relatedNodeIds.has(e.source) && (e.type === "TO_IDENTIFIER" || e.type === "HAS_EVIDENCE")) {
          relatedNodeIds.add(e.target);
        }
        if (e.type === "FILED" && relatedNodeIds.has(e.target)) {
          relatedNodeIds.add(e.source);
        }
      });

      const caseNodes = allNodes.filter((n) => n.type === "Case" && touchedCaseIds.includes(n.label));
      const totalExposure = caseNodes.reduce((s, n) => s + Number(n.meta?.reportedAmount || 0), 0);
      const frozenAmount = caseNodes.reduce((s, n) => s + Number(n.meta?.frozenAmount || 0), 0);
      const sharedIdents = allNodes
        .filter((n) => n.type === "Identifier" && relatedNodeIds.has(n.id))
        .map((n) => n.label);
      const victimCount = allNodes.filter((n) => n.type === "Victim" && relatedNodeIds.has(n.id)).length;
      const nodeIds = [...relatedNodeIds];
      const edgeIds = allEdges
        .filter((e) => relatedNodeIds.has(e.source) && relatedNodeIds.has(e.target))
        .map((e) => e.id);

      campaigns.unshift({
        id: isCycle ? "CAMP-CYCLE" : "CAMP-CASCADE",
        title: isCycle
          ? `Circular ${uniqueBanks.length}-Bank Laundering Ring`
          : `${uniqueBanks.length}-Hop Inter-Bank Sweep Cascade`,
        patternType: isCycle ? "CIRCULAR_SWEEP" : "MULTI_HOP_CASCADE",
        patternLabel: isCycle ? "Circular Bank Loop" : "Multi-Bank Sweep Chain",
        severity: "Critical",
        confidenceScore: isCycle ? 97 : 92,
        totalExposure,
        frozenAmount,
        caseCount: touchedCaseIds.length,
        caseIds: touchedCaseIds,
        victimCount,
        bankChain: chain,
        sharedIdentifiers: sharedIdents,
        fraudTypes: [...new Set(caseNodes.map((n) => String(n.meta?.fraudType || "")).filter(Boolean))],
        nodeIds,
        edgeIds,
        summary: `${isCycle ? "Circular sweep loop" : "Rapid onward sweep"} detected (${chain.join(" → ")}) spanning ${touchedCaseIds.length} complaints and ${sharedIdents.length} suspect handles.`,
      });
    }
  }

  return campaigns;
}

export async function linkCampaignPatternsFromNeo4j() {
  const graphData = await getFraudGraphFromNeo4j("");
  return {
    connected: graphData.connected,
    campaigns: graphData.campaigns || [],
    stats: graphData.stats,
  };
}

export async function syncSuspectDomainToNeo4j(caseId, domain, riskScore, riskLabel) {
  const driver = getDriver();
  if (!driver || !caseId || !domain) return { synced: false };
  const session = driver.session();
  try {
    await session.executeWrite(async (tx) => {
      await tx.run(
        `
        MERGE (c:Case {id: $caseId})
        MERGE (i:Identifier {value: $domain})
        SET i.kind = "Phishing Domain / APK",
            i.riskScore = $riskScore,
            i.riskLabel = $riskLabel
        MERGE (c)-[:LINKED_DOMAIN]->(i)
        `,
        {
          caseId,
          domain: String(domain).toLowerCase(),
          riskScore: neo4j.int(Math.round(riskScore || 0)),
          riskLabel: String(riskLabel || "Suspicious"),
        },
      );
    });
    return { synced: true };
  } finally {
    await session.close();
  }
}

export async function clearAllNeo4jData() {
  const driver = getDriver();
  if (!driver) return;
  const session = driver.session();
  try {
    await session.executeWrite((tx) => tx.run("MATCH (n) DETACH DELETE n"));
  } finally {
    await session.close();
  }
}

export async function closeNeo4jDriver() {
  if (cachedDriver) {
    await cachedDriver.close();
    cachedDriver = null;
  }
}
