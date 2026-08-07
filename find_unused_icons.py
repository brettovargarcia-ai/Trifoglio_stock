import re

with open('app/page.tsx', 'r') as f:
    content = f.read()

lucide_import_match = re.search(r"import\s+\{([^}]+)\}\s+from\s+'lucide-react';", content)
if lucide_import_match:
    icons_str = lucide_import_match.group(1)
    icons = [i.strip() for i in icons_str.split(',')]
    
    # Handle aliases
    real_icons = []
    for i in icons:
        if not i: continue
        parts = i.split(' as ')
        if len(parts) == 2:
            real_icons.append(parts[1].strip())
        else:
            real_icons.append(i.strip())
            
    print("Found icons:", real_icons)
    
    for icon in real_icons:
        occurrences = len(re.findall(r'\b' + icon + r'\b', content))
        if occurrences <= 1:
            print(f"UNUSED: {icon}")
