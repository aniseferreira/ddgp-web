import json

sql_path = "apps/api/database/raw/ddgp3-2_hipatia.sql"
old_entry_path = "apps/api/database/raw/ddgp3x_entry.json"
new_entry_path = "apps/api/database/raw/ddgp3-2_entry.json"
abrev_out_path = "apps/api/database/raw/abrev.json"

ESCAPE_MAP = {
    "0": "\0",
    "b": "\b",
    "n": "\n",
    "r": "\r",
    "t": "\t",
    "Z": "\x1a",
    "\\": "\\",
    "'": "'",
    '"': '"',
}

def parse_sql_values(values_str):
    rows = []
    i, n = 0, len(values_str)
    while i < n:
        while i < n and values_str[i] != "(":
            i += 1
        if i >= n:
            break
        i += 1
        row = []
        while i < n:
            while i < n and values_str[i] in " \t\r\n":
                i += 1
            if i >= n:
                break
            if values_str[i] == "'":
                i += 1
                buf = []
                while i < n:
                    ch = values_str[i]
                    if ch == "\\":
                        i += 1
                        if i < n:
                            buf.append(ESCAPE_MAP.get(values_str[i], values_str[i]))
                            i += 1
                    elif ch == "'":
                        if i + 1 < n and values_str[i + 1] == "'":
                            buf.append("'")
                            i += 2
                        else:
                            i += 1
                            break
                    else:
                        buf.append(ch)
                        i += 1
                row.append("".join(buf))
            else:
                start = i
                while i < n and values_str[i] not in ",)":
                    i += 1
                token = values_str[start:i].strip()
                row.append(None if token.upper() == "NULL" else token)
            while i < n and values_str[i] in " \t\r\n":
                i += 1
            if i < n and values_str[i] == ",":
                i += 1
            elif i < n and values_str[i] == ")":
                i += 1
                break
        rows.append(row)
    return rows

entries = {}
abrev_types = {}
abrev_rows = []

with open(sql_path, "r", encoding="utf-8") as f:
    for line in f:
        if line.startswith("INSERT INTO `entry` VALUES "):
            for row in parse_sql_values(line[len("INSERT INTO `entry` VALUES "):]):
                eid = str(row[0])
                entries[eid] = {
                    "id": eid,
                    "gchar": row[1],
                    "gword": row[2],
                    "pdesc": row[3],
                }
        elif line.startswith("INSERT INTO `abbrevtype` VALUES "):
            for row in parse_sql_values(line[len("INSERT INTO `abbrevtype` VALUES "):]):
                abrev_types[str(row[0])] = row[1]
        elif line.startswith("INSERT INTO `abbrev` VALUES "):
            abrev_rows.extend(parse_sql_values(line[len("INSERT INTO `abbrev` VALUES "):]))

with open(new_entry_path, "w", encoding="utf-8") as f:
    json.dump(entries, f, ensure_ascii=False, indent=2)

abrev_map = {}
for row in abrev_rows:
    abbr = row[2].strip()
    desc = row[3].strip()
    tipo = abrev_types.get(str(row[1]), "Gramatical")
    if abbr:
        abrev_map[abbr] = {"descricao": desc, "tipo": tipo}

with open(abrev_out_path, "w", encoding="utf-8") as f:
    json.dump(abrev_map, f, ensure_ascii=False, indent=2)

with open(old_entry_path, "r", encoding="utf-8") as f:
    old_entries = json.load(f)

print(f"✅ ddgp3x_entry.json (anterior): {len(old_entries):,} verbetes")
print(f"✅ ddgp3-2_entry.json (novo):    {len(entries):,} verbetes")
print(f"📈 Diferença líquida:            {len(entries) - len(old_entries):+,} verbetes")
print(f"✅ abrev.json atualizado:        {len(abrev_map):,} abreviaturas")
