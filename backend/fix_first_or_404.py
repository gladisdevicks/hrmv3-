import os, re

routes_dir = "app/routes"

# Pattern: SomeModel.objects(uid=var).first_or_404()
pattern = re.compile(r'(\w+\.objects\([^)]+\))\.first_or_404\(\)')

def replacement(m):
    query = m.group(1)
    return f'{query}.first()'

for fname in os.listdir(routes_dir):
    if not fname.endswith('.py'):
        continue
    fpath = os.path.join(routes_dir, fname)
    with open(fpath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    new_content = pattern.sub(replacement, content)
    
    if new_content != content:
        with open(fpath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Fixed: {fname}")

print("Done!")