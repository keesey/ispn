# Society content

News, literature, officers, council, committees, membership, events and documents for
phylonames.org. Edited through the CMS; migrated from the JSON in the old `keesey/phylonames`
repository.

- `<page>.md`: a page's text, in Markdown, with YAML frontmatter for its title, description and
  any page settings. E.g. `about.md` for `/about`.
- `governance.json`: the council (officers and members at large) and the committees, shown on
  `/about`. Each committee's `id` is its anchor there (`/about#cpn`).
- `paypal.json`: the PayPal account that membership and donation buttons pay into. It changes
  with the treasurer.

Email addresses are stored whole; the site assembles them in the browser so they do not appear
in the HTML.
