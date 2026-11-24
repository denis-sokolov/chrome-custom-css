# 1.5.0

- Styles are now compresssed to allow for larger CSS styles.
- If styles are too large even compressed, they now continue to work, they just don’t sync.

# 1.4.0

- It is now possible to elements based on their text, something not possible with pure CSS.

# 1.3.5

- Improve placeholder color.

# 1.3.4

- Revert CSS injection method because it provided us with a lower specificity.
- Add a big warning if exceeded maximum length.

# 1.3.3

- Change how CSS is injected. Now should show up as “injected stylesheet” in dev tools, and not interfere with the website’s DOM tree.

# 1.3.2

- Fixed code not showing up in the popup

# 1.3.1

- Fixed syntax highlighting performance

# 1.3.0

- Added syntax highlighting
