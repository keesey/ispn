# Society content

News, literature, officers, council, committees, membership, events and documents for
phylonames.org. Edited through the CMS; migrated from the JSON in the old `keesey/phylonames`
repository.

- `<page>.md`: a page's text, in Markdown, with YAML frontmatter for its title, description and
  any page settings. E.g. `about.md` for `/about`.
- `governance.json`: the council (officers and members at large) and the committees, shown on
  `/about`. Each committee's `id` is its anchor there (`/about#cpn`).
- `membership.md`: `/membership`. Its frontmatter lists the membership types (each `id` is its
  anchor, e.g. `/membership#student`; leave out `amount` for a donation) and the Treasurer's
  mailing address. The Treasurer's name and email come from `governance.json`.
- `news/<id>.md`: one news item each, named by date (`2024-10-02`, or `2020-06-08-a` and `-b`
  for two on one day). Frontmatter: `title`, `date`, `summary`, optional `link` (`href` and
  `label`). The three newest items appear on the home page. An item with text below its frontmatter gets
  its own page at `/news/<id>`.
- `paypal.json`: the PayPal account that membership and donation buttons pay into. It changes
  with the treasurer.

Email addresses are stored whole. In lists of people the site assembles them in the browser; in
Markdown text (e.g. `<cantino@ohio.edu>`) it shows them as "cantino at ohio.edu". Either way they
do not appear whole in the HTML.
