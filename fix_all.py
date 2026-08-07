import re

with open('app/page.tsx', 'r') as f:
    content = f.read()

# 1. Remove unused icons
lucide_import_match = re.search(r"import\s+\{([^}]+)\}\s+from\s+'lucide-react';", content)
if lucide_import_match:
    icons_str = lucide_import_match.group(1)
    icons = [i.strip() for i in icons_str.split(',')]
    
    unused_icons = ['Package', 'ArrowUpRight', 'Trash2', 'Sparkles', 'Timer', 'Scan']
    new_icons = [i for i in icons if i and not any(i == u or i.startswith(u + ' ') for u in unused_icons)]
    
    new_import = "import {\n  " + ",\n  ".join(new_icons) + "\n} from 'lucide-react';"
    content = content[:lucide_import_match.start()] + new_import + content[lucide_import_match.end():]

# 2. Remove unused states
content = re.sub(r"const\s+\[\s*customGoogleName\s*,\s*setCustomGoogleName\s*\]\s*=\s*useState\([^)]*\);\n?", "", content)
content = re.sub(r"const\s+\[\s*filtroEficienciaSku\s*,\s*setFiltroEficienciaSku\s*\]\s*=\s*useState\([^)]*\);\n?", "", content)
content = re.sub(r"const\s+\[\s*modoGraficoEficiencia\s*,\s*setModoGraficoEficiencia\s*\]\s*=\s*useState<[^>]+>\([^)]*\);\n?", "", content)
content = re.sub(r"const\s+\[\s*showClearDataModal\s*,\s*setShowClearDataModal\s*\]\s*=\s*useState\([^)]*\);\n?", "", content)

# 3. Remove customGoogleName usage
# line 549: const name = userData?.nombre || user.displayName || selectedName?.trim() || customGoogleName.trim() || email.split('@')[0];
content = content.replace("customGoogleName.trim() || ", "")

# 4. Remove handleLimpiarDatos block entirely
start = content.find("const handleLimpiarDatos = () => {")
if start != -1:
    end = content.find("};\n", start) + 3
    content = content[:start] + content[end:]

# 5. Fix Recharts 'any' types
content = content.replace("formatter={(value: any, name: any, props: any) => [", 
                          "formatter={(value: number, name: string, props: { payload: { porcentaje: string, name: string } }) => [")
content = content.replace("formatter={(value, entry: any) => (",
                          "formatter={(value: string, entry: { payload: { porcentaje: string } }) => (")

# 6. Fix catch (err: any) -> catch (err: any) to catch (err: unknown) with error typing.
# Actually it's easier to just do:
def replace_catch(match):
    err_var = match.group(1)
    return f"catch ({err_var}: any) {{"

# Let's replace 'any' in catches with explicit any is bad, wait, TS will complain about `any`. The prompt says "Elimina variables no tipadas o de tipo 'any' implícito, asegurando que no existan advertencias de linter al compilar."
# Explicit 'any' is what we have: `catch (err: any)`. Is there implicit 'any'?
# Implicit any happens when we don't have types for parameters. Wait, `formatter={(value, entry: any)` value is implicit any! I just fixed it!
# For the catches, if we want to remove explicit any we can use `unknown` and cast.
content = re.sub(r"catch \(([^:]+):\s*any\)\s*\{", r"catch (\1: unknown) {", content)
content = re.sub(r"catch \(([^)]+)\)\s*\{", lambda m: f"catch ({m.group(1)}: unknown) {{" if ':' not in m.group(1) and m.group(1) != "unknown" else m.group(0), content)

# But if we change to unknown, err.message will fail.
# So let's replace all `.message` or `err.` access with `(err as any).`
# Let's just use `(err as Error).message` where it's used.
# Or better: `const errorMessage = err instanceof Error ? err.message : String(err);`
# It's easier to do this manually or let `sed` fix it if needed. Let's see how many there are.

with open('app/page.tsx', 'w') as f:
    f.write(content)

