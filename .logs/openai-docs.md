# OpenAI Docs Notes

Used `$openai-docs` against official OpenAI developer docs.

Relevant guidance used:

- GPT-5.5 is the current/latest guidance page model and is a strong fit for complex production workflows and tool-heavy agents.
- OpenAI recommends outcome-first prompts, explicit success criteria, and structured outputs for reliable JSON.
- Structured Outputs are preferred over JSON mode where supported because they ensure schema adherence.
- Codex app image generation docs say image generation is useful for UI assets, banners, backgrounds, illustrations, sprite sheets, and placeholders, and built-in image generation uses `gpt-image-2`.

Implementation implication:

- Keep policy/eval OpenAI paths structured and fallback-safe.
- Do not make generated imagery a required runtime dependency.
- Use image generation as optional art direction/asset generation, not as the core simulation renderer.
