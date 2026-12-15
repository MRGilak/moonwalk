# frozen_string_literal: true

# Gives every note its own social-preview picture.
#
# bin/generate_note_og.py writes assets/og/notes/<slug>.png (run in CI before
# `jekyll build`). This hook sets the note's `image` front-matter value to that
# file, which jekyll-seo-tag turns into og:image / twitter:image. A note that
# already sets `image:` keeps it, and nothing happens if the file is missing
# (e.g. a local build without the generated images).
#
# The slug rule must match slug_for() in bin/generate_note_og.py.

Jekyll::Hooks.register :notes, :pre_render do |doc|
  next if doc.data["image"]

  rel = doc.relative_path.sub(%r{\A_notes/}, "").sub(/\.md\z/i, "").downcase
  slug = rel.gsub(/[^a-z0-9]+/, "-").gsub(/\A-+|-+\z/, "")
  file = File.join(doc.site.source, "assets", "og", "notes", "#{slug}.png")
  doc.data["image"] = "/assets/og/notes/#{slug}.png" if File.exist?(file)
end
