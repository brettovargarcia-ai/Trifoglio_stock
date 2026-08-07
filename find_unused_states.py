import re

with open('app/page.tsx', 'r') as f:
    content = f.read()

states = re.findall(r'const\s+\[\s*([a-zA-Z0-9_]+)\s*,\s*set[a-zA-Z0-9_]+\s*\]\s*=\s*useState', content)

for state in states:
    setter = "set" + state[0].upper() + state[1:]
    
    state_occ = len(re.findall(r'\b' + state + r'\b', content))
    setter_occ = len(re.findall(r'\b' + setter + r'\b', content))
    
    if state_occ <= 1 and setter_occ <= 1:
        print(f"UNUSED STATE AND SETTER: {state}")
    elif state_occ <= 1:
        print(f"UNUSED STATE (only setter used): {state}")
    elif setter_occ <= 1:
        print(f"UNUSED SETTER (only state used): {setter}")

