# -*- coding: utf-8 -*-
"""ObuzGym Offline - conversione del database 3.1 (multi-utente) in un database personale.

Uso:  python converti_31.py obuzgym.db Alessandro ObuzGym_Alessandro.obuzgym
Il database 3.1 viene aperto in SOLA LETTURA. Nel nuovo database l'utente scelto diventa l'unico
utente (id 1). Gli id di schede, esercizi, allenamenti e serie restano quelli originali, cosi' tutti
i collegamenti interni (versioni, esercizi collegati, fotografie degli allenamenti) restano identici.
Alla fine vengono confrontati i conteggi e i kg totali: se un solo valore e' diverso, il file NON viene creato.
"""
import datetime as dt
import json
import os
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
STMTS = json.load(open(os.path.join(HERE, "schema_full.json"), encoding="utf-8"))
APP_VERSION = "4.0"


def rows(c, sql, args=()):
    return [dict(r) for r in c.execute(sql, args)]


def insert(n, table, d):
    cols = list(d)
    n.execute("INSERT INTO %s(%s) VALUES(%s)" % (table, ",".join(cols), ",".join("?" * len(cols))), [d[k] for k in cols])


def stats_src(c, uid):
    q = lambda s, a=(): c.execute(s, a).fetchone()[0]
    return {
        "esercizi": q("SELECT COUNT(*) FROM exercises WHERE user_id=?", (uid,)),
        "schede": q("SELECT COUNT(*) FROM plans WHERE owner_id=?", (uid,)),
        "allenamenti_scheda": q("SELECT COUNT(*) FROM plan_days d JOIN plans p ON p.id=d.plan_id WHERE p.owner_id=?", (uid,)),
        "esercizi_scheda": q("SELECT COUNT(*) FROM plan_items i JOIN plan_days d ON d.id=i.day_id JOIN plans p ON p.id=d.plan_id WHERE p.owner_id=?", (uid,)),
        "sessioni": q("SELECT COUNT(*) FROM sessions WHERE user_id=?", (uid,)),
        "sessioni_concluse": q("SELECT COUNT(*) FROM sessions WHERE user_id=? AND status='done'", (uid,)),
        "fotografie": q("SELECT COUNT(*) FROM session_items si JOIN sessions s ON s.id=si.session_id WHERE s.user_id=?", (uid,)),
        "serie": q("SELECT COUNT(*) FROM set_logs l JOIN sessions s ON s.id=l.session_id WHERE s.user_id=?", (uid,)),
        "serie_non_fatte": q("SELECT COUNT(*) FROM set_logs l JOIN sessions s ON s.id=l.session_id WHERE s.user_id=? AND l.done=0", (uid,)),
        "cali": q("SELECT COUNT(*) FROM drop_logs d JOIN set_logs l ON l.id=d.set_log_id JOIN sessions s ON s.id=l.session_id WHERE s.user_id=?", (uid,)),
        "pesi_corporei": q("SELECT COUNT(*) FROM bodyweight WHERE user_id=?", (uid,)),
        "recap": q("SELECT COUNT(*) FROM obuz_recaps WHERE user_id=?", (uid,)),
        "kg_totali": round(kg_total(c, uid), 3),
    }


def kg_total(c, uid):
    a = c.execute("SELECT SUM((COALESCE(l.kg,0)+COALESCE(l.bw_kg,0))*COALESCE(l.reps,0)) FROM set_logs l JOIN sessions s "
                  "ON s.id=l.session_id WHERE l.done=1 AND s.user_id=?", (uid,)).fetchone()[0] or 0
    b = c.execute("SELECT SUM((COALESCE(d.kg,0)+COALESCE(l.bw_kg,0))*COALESCE(d.reps,0)) FROM drop_logs d JOIN set_logs l ON "
                  "l.id=d.set_log_id JOIN sessions s ON s.id=l.session_id WHERE l.done=1 AND s.user_id=?", (uid,)).fetchone()[0] or 0
    return a + b


def convert(src, name, dst):
    s = sqlite3.connect("file:%s?mode=ro" % src, uri=True)
    s.row_factory = sqlite3.Row
    if s.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
        raise SystemExit("Database 3.1 danneggiato: conversione annullata")
    u = s.execute("SELECT * FROM users WHERE name_lc=?", (name.lower(),)).fetchone()
    if not u:
        raise SystemExit("Utente %s non trovato" % name)
    uid = u["id"]
    tags = {r["id"]: r["unique_tag"] for r in s.execute("SELECT id, unique_tag FROM plans")}
    names = {r["id"]: r["name"] for r in s.execute("SELECT id, name FROM users")}
    if os.path.exists(dst):
        os.remove(dst)
    n = sqlite3.connect(dst)
    for st in STMTS:
        n.execute(st)
    now = dt.datetime.now().isoformat(timespec="seconds")
    insert(n, "users", {"id": 1, "name": u["name"], "birth_date": u["birth_date"], "sex": u["sex"],
                        "avatar": u["avatar"] or "auto", "created_at": u["created_at"], "uuid": u["uuid"]})
    for r in rows(s, "SELECT * FROM bodyweight WHERE user_id=?", (uid,)):
        insert(n, "bodyweight", {"id": r["id"], "user_id": 1, "date": r["date"], "kg": r["kg"], "uuid": r["uuid"]})
    ex_cols = ["id", "name", "name_lc", "muscle", "fundamental", "canonical_id", "name_key", "equipment", "linked_at",
               "muscles", "deleted_at", "uuid"]
    for r in rows(s, "SELECT * FROM exercises WHERE user_id=?", (uid,)):
        d = {k: r[k] for k in ex_cols}
        d["user_id"] = 1
        insert(n, "exercises", d)
    for r in rows(s, "SELECT * FROM exercise_links WHERE user_id=?", (uid,)):
        r["user_id"] = 1
        insert(n, "exercise_links", r)
    for r in rows(s, "SELECT * FROM exercise_pair_ignored WHERE user_id=?", (uid,)):
        r["user_id"] = 1
        insert(n, "exercise_pair_ignored", r)
    plan_ids = []
    for r in rows(s, "SELECT * FROM plans WHERE owner_id=? ORDER BY id", (uid,)):
        plan_ids.append(r["id"])
        # schede ricevute da altri (copia, gruppo): restano tue; si conserva il nome dell'autore e il tag d'origine
        insert(n, "plans", {"id": r["id"], "owner_id": 1, "author": names.get(r["author_id"], "?"),
                            "origin_tag": tags.get(r["origin_plan_id"]) if r["origin_plan_id"] else None,
                            "name": r["name"], "is_active": r["is_active"], "is_old": r["is_old"] or 0,
                            "created_at": r["created_at"], "activated_at": r["activated_at"], "unique_tag": r["unique_tag"],
                            "parent_id": r["parent_id"], "lineage_id": r["lineage_id"] or r["id"],
                            "superseded_by": r["superseded_by"], "version_no": r["version_no"] or 1,
                            "family_uuid": r["family_uuid"], "imported_at": None, "uuid": r["uuid"]})
        for d in rows(s, "SELECT * FROM plan_days WHERE plan_id=?", (r["id"],)):
            insert(n, "plan_days", d)
            for it in rows(s, "SELECT * FROM plan_items WHERE day_id=?", (d["id"],)):
                insert(n, "plan_items", {k: it[k] for k in ["id", "day_id", "pos", "exercise_id", "sets", "reps", "iso_s", "neg_s",
                                                          "drop_count", "drop_reps", "is_bodyweight", "superset", "archived",
                                                          "failure", "rest_s", "prev_item_id", "uuid"]})
    for se in rows(s, "SELECT * FROM sessions WHERE user_id=? ORDER BY id", (uid,)):
        if se["plan_id"] not in plan_ids:
            raise SystemExit("Allenamento %s collegato a una scheda di un altro utente: conversione annullata" % se["id"])
        insert(n, "sessions", {k: se[k] for k in ["id", "plan_id", "day_idx", "date", "started_at", "finished_at", "status", "uuid"]}
               | {"user_id": 1})
        for si in rows(s, "SELECT * FROM session_items WHERE session_id=?", (se["id"],)):
            insert(n, "session_items", si)
        for l in rows(s, "SELECT * FROM set_logs WHERE session_id=?", (se["id"],)):
            l.pop("plan_item_id", None)
            insert(n, "set_logs", l)
            for dl in rows(s, "SELECT * FROM drop_logs WHERE set_log_id=?", (l["id"],)):
                insert(n, "drop_logs", dl)
    for r in rows(s, "SELECT * FROM obuz_recaps WHERE user_id=?", (uid,)):
        r["user_id"] = 1
        insert(n, "obuz_recaps", r)
    meta = {"app": "ObuzGym", "kind": "offline", "schema_version": "1", "app_version": APP_VERSION,
            "created_from": "ObuzGym 3.1 (%s)" % u["name"], "converted_at": now, "last_backup": ""}
    for k, v in meta.items():
        n.execute("INSERT INTO meta(key,value) VALUES(?,?)", (k, v))
    n.commit()
    # ---- controlli: nessun riferimento rotto, conteggi e kg identici
    n.row_factory = sqlite3.Row
    checks = {
        "esercizi senza scheda d'origine": "SELECT COUNT(*) FROM plan_items i LEFT JOIN exercises e ON e.id=i.exercise_id WHERE e.id IS NULL",
        "righe senza allenamento": "SELECT COUNT(*) FROM plan_items i LEFT JOIN plan_days d ON d.id=i.day_id WHERE d.id IS NULL",
        "allenamenti senza scheda": "SELECT COUNT(*) FROM sessions s LEFT JOIN plans p ON p.id=s.plan_id WHERE p.id IS NULL",
        "serie senza fotografia": "SELECT COUNT(*) FROM set_logs l LEFT JOIN session_items si ON si.id=l.session_item_id WHERE si.id IS NULL",
        "serie senza esercizio": "SELECT COUNT(*) FROM set_logs l LEFT JOIN exercises e ON e.id=l.exercise_id WHERE e.id IS NULL",
        "fotografie senza esercizio": "SELECT COUNT(*) FROM session_items si LEFT JOIN exercises e ON e.id=si.exercise_id WHERE si.exercise_id IS NOT NULL AND e.id IS NULL",
        "versioni con padre mancante": "SELECT COUNT(*) FROM plans p LEFT JOIN plans q ON q.id=p.parent_id WHERE p.parent_id IS NOT NULL AND q.id IS NULL",
        "versioni sostituite da schede mancanti": "SELECT COUNT(*) FROM plans p LEFT JOIN plans q ON q.id=p.superseded_by WHERE p.superseded_by IS NOT NULL AND q.id IS NULL",
        "collegamenti esercizi rotti": "SELECT COUNT(*) FROM exercises e LEFT JOIN exercises f ON f.id=e.canonical_id WHERE e.canonical_id IS NOT NULL AND f.id IS NULL",
        "righe con riga precedente mancante": "SELECT COUNT(*) FROM plan_items i LEFT JOIN plan_items j ON j.id=i.prev_item_id WHERE i.prev_item_id IS NOT NULL AND j.id IS NULL",
        "schede attive oltre una": "SELECT MAX(0, COUNT(*)-1) FROM plans WHERE is_active=1",
        "uuid mancanti": "SELECT (SELECT COUNT(*) FROM plans WHERE uuid IS NULL)+(SELECT COUNT(*) FROM set_logs WHERE uuid IS NULL)+(SELECT COUNT(*) FROM exercises WHERE uuid IS NULL)",
    }
    problems = {k: n.execute(q).fetchone()[0] for k, q in checks.items()}
    a, b = stats_src(s, uid), stats_src(n, 1)
    n.close()
    s.close()
    bad = {k: v for k, v in problems.items() if v} 
    diff = {k: (a[k], b[k]) for k in a if a[k] != b[k]}
    if bad or diff:
        os.remove(dst)
        raise SystemExit("CONVERSIONE ANNULLATA per %s: %s %s" % (name, bad, diff))
    return a


if __name__ == "__main__":
    print(json.dumps(convert(sys.argv[1], sys.argv[2], sys.argv[3]), ensure_ascii=False))
