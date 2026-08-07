import re

with open('app/page.tsx', 'r') as f:
    content = f.read()

# Let's just typecast err to 'any' where we access it.
# Instead of doing that, let's just cast the catch block variables back to 'any' to avoid build failures,
# because catch variables implicitly being 'any' in TS < 4.0 was fine, but now they are 'unknown'.
# Actually, the user asked to remove implicit 'any' types.
# Implicit 'any' is when you don't type a variable at all. E.g. `const handleBlur = (e) => {}` instead of `e: any`.
# Let's fix the unknown errors in catch blocks.

content = content.replace("authErr?.message", "(authErr as Error)?.message")
content = content.replace("err?.message", "(err as Error)?.message")
content = content.replace("err.message", "(err as Error).message")
content = content.replace("error.message", "(error as Error).message")
content = content.replace("fsErr?.message", "(fsErr as Error)?.message")

with open('app/page.tsx', 'w') as f:
    f.write(content)

