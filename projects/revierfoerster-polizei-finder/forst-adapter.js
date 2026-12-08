// Amtliche Forst-Zuständigkeit per WMS GetFeatureInfo (Konfiguration: forst-quellen.json)
(function () {
  function parseFeatures(text, format) {
    const out = [];
    if (/json/.test(format)) {
      const j = JSON.parse(text);
      (j.features || []).forEach(f => {
        const o = {}; // Schlüssel trimmen (NRW liefert z. B. "PLZ ")
        Object.entries(f.properties || f.attributes || {}).forEach(([k, v]) => { o[k.trim()] = v; });
        out.push(o);
      });
      return out;
    }
    if (/gml|xml/.test(format)) {
      const xml = new DOMParser().parseFromString(text, "text/xml");
      const all = xml.getElementsByTagName("*");
      for (const el of all) {
        const ln = el.localName;
        const isFeature = /_feature$/.test(ln) || (el.parentNode && el.parentNode.localName === "featureMember");
        if (!isFeature) continue;
        const props = {};
        for (const c of el.children) if (!c.children.length) props[c.localName] = c.textContent.trim();
        out.push(props);
      }
      return out;
    }
    // text/plain: "key: value" (ArcGIS/deegree) oder "key = value" (GeoServer) oder "@layer\nkopf;...\nwerte;..." (NRW)
    if (/^@/m.test(text)) {
      text.split(/^@/m).filter(Boolean).forEach(block => {
        const lines = block.split(/\r?\n/).filter(l => l.trim());
        const head = (lines[1] || "").split(";");
        for (const row of lines.slice(2)) {
          const vals = row.split(";"), o = {};
          head.forEach((h, i) => { if (h.trim()) o[h.trim()] = (vals[i] || "").trim(); });
          out.push(o);
        }
      });
      return out;
    }
    let cur = null;
    text.split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s+([\wÄÖÜäöüß .\-()]+?)\s*[:=]\s(.*)$/);
      if (m) { (cur = cur || {})[m[1].trim()] = m[2].trim(); }
      else if (cur && Object.keys(cur).length) { out.push(cur); cur = null; }
    });
    if (cur && Object.keys(cur).length) out.push(cur);
    return out;
  }

  function pick(features, role) {
    if (!role) return null;
    const f = features.find(p => p[role.match] && (!role.filterField || p[role.filterField] === role.filterValue));
    if (!f) return null;
    const g = k => (role[k] && f[role[k]]) ? String(f[role[k]]).trim() || null : null;
    const name = g("name");
    const leiter = g("leiter") || [g("vorname"), g("nachname")].filter(Boolean).join(" ") || null;
    const street = [g("strasse"), g("hausnr")].filter(Boolean).join(" ");
    const city = [g("plz"), g("ort")].filter(Boolean).join(" ");
    let web = g("web");
    if (web && !/^https?:/.test(web)) web = "https://" + web;
    return {
      name, label: name ? (role.prefix || "") + name : null, leiter,
      address: [street, city].filter(Boolean).join(", ") || null,
      phone: g("telefon"), mobil: g("mobil"), email: g("email"),
      web: web ? web.replace(/^http:/, "https:") : null
    };
  }

  async function query(cfg, lat, lon) {
    const d = 0.0005;
    const url = cfg.url + (cfg.url.includes("?") ? "&" : "?") +
      "SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:4326" +
      `&LAYERS=${cfg.layers}&QUERY_LAYERS=${cfg.layers}&BBOX=${lat - d},${lon - d},${lat + d},${lon + d}` +
      `&WIDTH=101&HEIGHT=101&I=50&J=50&FEATURE_COUNT=20&INFO_FORMAT=${encodeURIComponent(cfg.format)}`;
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
      if (!res.ok) return null;
      const feats = parseFeatures(await res.text(), cfg.format);
      const amt = pick(feats, cfg.amt), revier = pick(feats, cfg.revier);
      // Kontakt-Ergänzung aus der zusammengestellten Liste (forst-quellen.json → kontakte)
      if (amt && cfg.kontakte) {
        const norm = x => String(x || "").toLowerCase().replace(/[^a-zäöüß]/g, "");
        const key = Object.keys(cfg.kontakte).find(k => norm(k) === norm(amt.name));
        const k = key && cfg.kontakte[key];
        if (k) {
          amt.address = amt.address || k.adresse || null;
          amt.phone = amt.phone || k.telefon || null;
          amt.email = amt.email || k.email || null;
          amt.web = amt.web || k.web || null;
          amt.ausListe = true;
        }
      }
      if (!amt && !revier) return null;
      return { official: true, org: cfg.org, amt, revier, lizenz: cfg.lizenz, hinweis: cfg.hinweis || null, fallbackWeb: cfg.fallbackWeb || null };
    } catch (e) { return null; } finally { clearTimeout(t); }
  }

  window.ForstAdapter = { parseFeatures, pick, query };
})();
