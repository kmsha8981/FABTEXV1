(() => {
  "use strict";

  if (typeof window.__FABTEX_BACKUP_CLEANUP === "function") window.__FABTEX_BACKUP_CLEANUP();
  const backupLifecycle = new AbortController();
  let dailyCheckTimer = null;
  window.__FABTEX_BACKUP_CLEANUP = () => {
    if (dailyCheckTimer !== null) window.clearInterval(dailyCheckTimer);
    dailyCheckTimer = null;
    backupLifecycle.abort();
    if (window.__FABTEX_BACKUP_CLEANUP) delete window.__FABTEX_BACKUP_CLEANUP;
  };

  const DB_NAME = "FABTEX_DB";
  const FORMAT = "FABTEX IndexedDB backup";
  const FORMAT_VERSION = 1;
  const DAILY_PREFIX = "FABTEX-daily-";
  const SAFETY_PREFIX = "FABTEX-pre-restore-safety-";
  let directoryHandle = null;
  let selectedBackup = null;
  let busy = false;

  const root = () => document.querySelector(".backup-recovery-content");
  const byText = (selector) => root()?.querySelector(selector);
  const buttons = () => root()?.querySelectorAll("button") || [];
  const primaryButton = () => [...buttons()].find(button => button.textContent.trim() === "Create Full Backup");
  const chooseButton = () => [...buttons()].find(button => button.textContent.trim() === "Choose File");
  const restoreButton = () => [...buttons()].find(button => button.textContent.trim() === "Restore Selected Backup");

  function showMessage(message, type = "info") {
    window.FABTEXTopbarNotification?.show(message, type);
    let node = byText(".backup-runtime-message");
    if (!node) {
      node = document.createElement("p");
      node.className = "backup-runtime-message";
      node.setAttribute("role", type === "error" ? "alert" : "status");
      const heading = byText(".backup-page-heading");
      heading?.insertAdjacentElement("afterend", node);
    }
    node.className = "backup-runtime-message is-" + type;
    node.textContent = message;
  }

  function setBusy(value) {
    busy = value;
    [primaryButton(), chooseButton(), restoreButton()].filter(Boolean).forEach(button => {
      button.disabled = value || (button === restoreButton() && !selectedBackup);
    });
  }

  function getDb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB is not available in this browser."));
      if (typeof indexedDB.databases !== "function") return reject(new Error("This browser cannot safely inspect existing databases. Backup and restore are stopped to protect your data."));
      indexedDB.databases().then(list => {
        const found = list.find(item => item.name === DB_NAME);
        if (!found) throw new Error("FABTEX_DB was not found. No database was created or changed.");
        const request = indexedDB.open(DB_NAME);
        request.onupgradeneeded = () => {
          request.transaction.abort();
          reject(new Error("FABTEX_DB changed while opening. Operation stopped without applying a schema upgrade."));
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => db.close();
          resolve(db);
        };
        request.onerror = () => reject(request.error || new Error("Unable to open FABTEX_DB."));
        request.onblocked = () => reject(new Error("Close other FABTEX tabs and retry."));
      }).catch(reject);
    });
  }

  function readSnapshot() {
    return getDb().then(db => new Promise((resolve, reject) => {
      const storeNames = Array.from(db.objectStoreNames).sort();
      if (!storeNames.length) { db.close(); reject(new Error("FABTEX_DB has no object stores. Backup stopped.")); return; }
      let tx;
      try { tx = db.transaction(storeNames, "readonly"); }
      catch (error) { db.close(); reject(error); return; }
      const stores = {};
      let remaining = storeNames.length;
      let failed = false;
      storeNames.forEach(name => {
        const request = tx.objectStore(name).getAll();
        request.onsuccess = () => {
          stores[name] = request.result || [];
          remaining -= 1;
          if (remaining === 0 && !failed) {
            const counts = Object.fromEntries(storeNames.map(store => [store, stores[store].length]));
            resolve({ name: db.name, version: db.version, stores, counts, storeNames });
          }
        };
        request.onerror = () => {
          if (failed) return;
          failed = true;
          reject(request.error || new Error("Unable to read store " + name + "."));
        };
      });
      tx.onabort = tx.onerror = () => {
        if (!failed) reject(tx.error || new Error("Database read failed."));
      };
      tx.oncomplete = () => db.close();
    }));
  }

  async function digest(text) {
    if (!crypto.subtle) throw new Error("Secure integrity verification is unavailable in this browser context.");
    const bytes = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, "0")).join("");
  }

  async function makePayload(kind) {
    const snapshot = await readSnapshot();
    const payload = {
      format: FORMAT,
      formatVersion: FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      backupType: kind,
      database: { name: snapshot.name, version: snapshot.version },
      stores: snapshot.stores,
      recordCounts: snapshot.counts
    };
    const canonical = JSON.stringify(payload);
    payload.integrity = { algorithm: "SHA-256", digest: await digest(canonical) };
    return payload;
  }

  async function validatePayload(payload, currentSchema = null) {
    if (!payload || payload.format !== FORMAT || payload.formatVersion !== FORMAT_VERSION ||
        !payload.database || payload.database.name !== DB_NAME ||
        !Number.isInteger(payload.database.version) || !payload.stores ||
        typeof payload.stores !== "object" || Array.isArray(payload.stores) ||
        !payload.integrity || payload.integrity.algorithm !== "SHA-256" ||
        typeof payload.integrity.digest !== "string") {
      throw new Error("The selected file is not a supported FABTEX JSON backup.");
    }
    const integrity = payload.integrity.digest;
    const copy = { ...payload };
    delete copy.integrity;
    if (await digest(JSON.stringify(copy)) !== integrity) throw new Error("Backup integrity verification failed. The file may be incomplete or modified.");
    const names = Object.keys(payload.stores).sort();
    if (!names.length || names.some(name => !Array.isArray(payload.stores[name]))) throw new Error("Backup store data is incomplete or invalid.");
    const counts = {};
    names.forEach(name => { counts[name] = payload.stores[name].length; });
    if (JSON.stringify(counts) !== JSON.stringify(payload.recordCounts)) throw new Error("Backup record counts do not match its data.");
    if (currentSchema) {
      if (payload.database.version !== currentSchema.version ||
          JSON.stringify(names) !== JSON.stringify(currentSchema.storeNames)) {
        throw new Error("Backup database version or object stores do not exactly match the current FABTEX_DB. Restore is blocked; no data was changed.");
      }
    }
    return { names, counts };
  }

  async function currentSchema() {
    const db = await getDb();
    const schema = { version: db.version, storeNames: Array.from(db.objectStoreNames).sort() };
    db.close();
    return schema;
  }

  function fileName(prefix) {
    return prefix + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  }

  async function writeAndVerify(directory, name, payload) {
    if (!directory || typeof directory.getFileHandle !== "function") throw new Error("Selected device folder is not available.");
    const handle = await directory.getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    const text = JSON.stringify(payload, null, 2);
    try {
      await writable.write(text);
      await writable.close();
    } catch (error) {
      try { await writable.abort(); } catch (_) {}
      throw error;
    }
    const savedFile = await handle.getFile();
    const savedText = await savedFile.text();
    const savedPayload = JSON.parse(savedText);
    await validatePayload(savedPayload);
    if (savedText !== text) throw new Error("Saved backup differs from the generated file. Existing backups were not rotated.");
    return { name, size: savedFile.size, payload: savedPayload };
  }

  function downloadBackup(payload, prefix) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName(prefix);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function chooseDirectory() {
    if (typeof window.showDirectoryPicker !== "function") throw new Error("This browser does not support selecting a device folder. Use the browser's JSON download fallback.");
    directoryHandle = await window.showDirectoryPicker({ mode: "readwrite" });
    if (!directoryHandle || (await directoryHandle.queryPermission({ mode: "readwrite" })) !== "granted") {
      const permission = await directoryHandle.requestPermission({ mode: "readwrite" });
      if (permission !== "granted") throw new Error("Folder permission was not granted. No backup was written.");
    }
    return directoryHandle;
  }

  async function dailyFiles(directory) {
    const files = [];
    for await (const [name, handle] of directory.entries()) {
      if (handle.kind !== "file" || !name.startsWith(DAILY_PREFIX) || !name.endsWith(".json")) continue;
      try {
        const file = await handle.getFile();
        const payload = JSON.parse(await file.text());
        await validatePayload(payload);
        files.push({ name, handle, modified: file.lastModified });
      } catch (_) {
        // Invalid files are preserved and never counted toward verified retention.
      }
    }
    return files.sort((a, b) => b.modified - a.modified);
  }

  async function rotateDaily(directory, newestName) {
    const files = await dailyFiles(directory);
    const keep = files.filter(item => item.name !== newestName);
    for (const old of keep.slice(6)) await directory.removeEntry(old.name);
  }

  async function createBackup(kind, useDirectory) {
    const payload = await makePayload(kind);
    const validation = await validatePayload(payload, await currentSchema());
    const name = fileName(kind === "daily" ? DAILY_PREFIX : kind === "safety" ? SAFETY_PREFIX : "FABTEX-manual-");
    if (useDirectory && directoryHandle) {
      const saved = await writeAndVerify(directoryHandle, name, payload);
      if (kind === "daily") await rotateDaily(directoryHandle, name);
      return { name: saved.name, size: saved.size, counts: validation.counts, location: "selected device folder" };
    }
    downloadBackup(payload, kind === "safety" ? SAFETY_PREFIX : "FABTEX-manual-");
    return { name, size: new Blob([JSON.stringify(payload)]).size, counts: validation.counts, location: "browser download" };
  }

  function renderStatus(schema, lastBackup) {
    const values = root()?.querySelectorAll(".backup-status-item strong");
    if (values?.length >= 3) {
      values[0].textContent = DB_NAME;
      values[1].textContent = String(schema.version);
      values[2].textContent = lastBackup || "Not available";
    }
    const pill = byText(".backup-database-card .backup-status-pill");
    if (pill) { pill.textContent = "Available"; pill.className = "backup-status-pill is-neutral"; }
  }

  async function renderHistory() {
    const body = byText(".backup-history-table tbody");
    const count = byText(".backup-count");
    if (!body) return;
    const files = directoryHandle ? await dailyFiles(directoryHandle) : [];
    if (count) count.textContent = files.length + " verified backups";
    body.replaceChildren();
    if (!files.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 5;
      cell.className = "backup-empty-state";
      cell.textContent = directoryHandle ? "No verified daily backups found in the selected folder." : "Select a device folder by creating a backup to inspect its daily backup history.";
      row.appendChild(cell); body.appendChild(row); return;
    }
    for (const item of files) {
      const file = await item.handle.getFile();
      const payload = JSON.parse(await file.text());
      const row = document.createElement("tr");
      [new Date(payload.exportedAt).toLocaleString(), String(payload.database.version), file.size + " bytes", "Verified", "Daily"].forEach(value => {
        const cell = document.createElement("td"); cell.textContent = value; row.appendChild(cell);
      });
      body.appendChild(row);
    }
  }

  async function runDailyBackup() {
    if (!directoryHandle || busy) return;
    try {
      const files = await dailyFiles(directoryHandle);
      const today = new Date().toLocaleDateString();
      const alreadyCreated = files.some(item => {
        const stamp = new Date(item.modified).toLocaleDateString();
        return stamp === today;
      });
      if (alreadyCreated) return;
      const result = await createBackup("daily", true);
      renderStatus(await currentSchema(), new Date().toLocaleString());
      await renderHistory();
      showMessage("Daily backup verified and saved as " + result.name + ".", "success");
    } catch (error) {
      showMessage("Daily backup was not completed: " + (error.message || "Unknown error") + ". Existing verified backups were preserved.", "warning");
    }
  }

  let dailyCheckStarted = false;
  function startDailyChecks() {
    if (dailyCheckStarted) return;
    dailyCheckStarted = true;
    dailyCheckTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") runDailyBackup();
    }, 15 * 60 * 1000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") runDailyBackup();
    }, { signal: backupLifecycle.signal });
  }

  async function inspectDatabase() {
    try {
      const schema = await currentSchema();
      renderStatus(schema, "Not available");
      await renderHistory();
    } catch (error) {
      showMessage(error.message || "Unable to inspect FABTEX_DB.", "error");
    }
  }

  async function handleCreate() {
    if (busy) return;
    setBusy(true);
    try {
      if (!directoryHandle) {
        try { await chooseDirectory(); }
        catch (error) {
          if (error.name === "AbortError") throw new Error("Folder selection was cancelled. No backup was created.");
          if (typeof window.showDirectoryPicker !== "function") {
            const payload = await makePayload("manual");
            await validatePayload(payload, await currentSchema());
            downloadBackup(payload, "FABTEX-manual-");
            showMessage("Verified JSON backup generated. Browser folder access is unsupported; check the browser download location.", "warning");
            return;
          }
          throw error;
        }
      }
      const result = await createBackup("manual", true);
      renderStatus(await currentSchema(), new Date().toLocaleString());
      await renderHistory();
      showMessage("Full backup verified and saved as " + result.name + " in the selected device folder.", "success");
    } catch (error) {
      showMessage(error.message || "Backup failed. Existing backups were preserved.", "error");
    } finally { setBusy(false); }
  }

  async function handleChooseFile() {
    if (busy) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      setBusy(true);
      try {
        const payload = JSON.parse(await file.text());
        const schema = await currentSchema();
        const result = await validatePayload(payload, schema);
        selectedBackup = payload;
        const preview = result.names.map(name => name + ": " + result.counts[name]).join(", ");
        showMessage("Backup validated. Database version " + payload.database.version + ". Stores and record counts: " + preview + ". Restore is available after a verified Pre-Restore Safety Backup can be saved.", "success");
        if (restoreButton()) restoreButton().disabled = false;
      } catch (error) {
        selectedBackup = null;
        if (restoreButton()) restoreButton().disabled = true;
        showMessage(error.message || "Unable to validate the selected backup.", "error");
      } finally { setBusy(false); }
    }, { once: true });
    input.click();
  }

  async function handleRestore() {
    if (busy || !selectedBackup) return;
    if (!window.confirm("Restore the selected backup and replace all current FABTEX_DB records? This action cannot be undone without the safety backup.")) return;
    setBusy(true);
    try {
      if (!directoryHandle) await chooseDirectory();
      const safety = await createBackup("safety", true);
      if (!safety || !safety.name) throw new Error("Pre-Restore Safety Backup could not be verified. Restore was stopped.");
      await validatePayload(selectedBackup, await currentSchema());
      const db = await getDb();
      const names = Array.from(db.objectStoreNames).sort();
      if (JSON.stringify(names) !== JSON.stringify(Object.keys(selectedBackup.stores).sort())) {
        db.close();
        throw new Error("Database stores changed after preview. Restore was stopped.");
      }
      await new Promise((resolve, reject) => {
        const tx = db.transaction(names, "readwrite");
        names.forEach(name => {
          const store = tx.objectStore(name);
          store.clear();
          selectedBackup.stores[name].forEach(record => store.add(record));
        });
        tx.oncomplete = resolve;
        tx.onabort = tx.onerror = () => reject(tx.error || new Error("Atomic restore failed. IndexedDB rolled back the transaction."));
      });
      db.close();
      const after = await readSnapshot();
      names.forEach(name => {
        if (after.stores[name].length !== selectedBackup.stores[name].length) throw new Error("Post-restore record-count verification failed. Keep the safety backup for recovery.");
      });
      selectedBackup = null;
      if (restoreButton()) restoreButton().disabled = true;
      renderStatus(await currentSchema(), "Pre-Restore safety backup saved");
      await renderHistory();
      showMessage("Restore completed and record counts verified. Pre-Restore Safety Backup retained: " + safety.name + ".", "success");
    } catch (error) {
      showMessage((error.message || "Restore failed.") + " The Pre-Restore Safety Backup, if created, has been retained.", "error");
    } finally { setBusy(false); }
  }

  function initialize() {
    const page = root();
    if (!page || page.dataset.backupRecoveryReady === "true") return;
    page.dataset.backupRecoveryReady = "true";
    const create = primaryButton();
    const choose = chooseButton();
    const restore = restoreButton();
    if (create) { create.disabled = false; create.addEventListener("click", handleCreate); }
    if (choose) { choose.disabled = false; choose.addEventListener("click", handleChooseFile); }
    if (restore) { restore.disabled = true; restore.addEventListener("click", handleRestore); }
    const note = page.querySelectorAll(".backup-control-note");
    if (note[0]) note[0].textContent = "Choose a device folder when prompted. The saved JSON file is read back and verified.";
    if (note[1]) note[1].textContent = "Daily folder backups require supported browser permissions and an active FABTEX session. Browser downloads remain available as a manual fallback.";
    if (note[2]) note[2].textContent = "Restore requires a verified Pre-Restore Safety Backup in the selected device folder.";
    const tag = byText(".backup-stage-tag");
    if (tag) tag.textContent = "FUNCTIONALITY PREVIEW";
    inspectDatabase();
  }

  initialize();
  window.addEventListener("pageshow", initialize, { signal: backupLifecycle.signal });
})();