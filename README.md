# Queryweft

Before upgrading an API description, find the places where clients send lists in query strings. Queryweft shows which settings to carry over to OpenAPI 3.0 and which declarations need a closer look.

## What it does

Queryweft reads a Swagger 2.0 JSON document and prints a review list. For example, a Swagger query array with no separator specified uses commas. Its OpenAPI 3.0 settings should explicitly include `style: form` and `explode: false` to retain that behavior. Tab-delimited arrays and parameter or path references are flagged for manual review.

## Quick start

From this package's source directory, pack and install it locally.

```sh
npm pack --offline
npm install --offline --no-audit --no-fund --global --prefix "$PWD/.local" ./queryweft-0.1.0.tgz
export PATH="$PWD/.local/bin:$PATH"
```

Create a small API description and run the check.

```sh
cat > swagger.json <<'JSON'
{"swagger":"2.0","info":{"title":"Shelf","version":"1"},"paths":{"/books":{"get":{"parameters":[{"name":"genre","in":"query","type":"array","items":{"type":"string"}}],"responses":{"200":{"description":"OK"}}}}}}
JSON
queryweft < swagger.json
```

Expected output, with exit status 0:

```json
{
  "target": "3.0.4",
  "reviewRequired": false,
  "findings": [
    {
      "pointer": "/paths/~1books/get/parameters/0",
      "status": "mapped",
      "format": "csv",
      "defaulted": true,
      "openapi30": {
        "style": "form",
        "explode": false
      }
    }
  ]
}
```

## Common examples

Save the report for an upgrade review. Exit status 1 still writes the report.

```sh
queryweft < swagger.json > serialization-review.json
```

If a report flags `tab-delimited`, check a real request against the server before choosing a replacement. If it flags a reference, inspect the referenced declaration separately.

## API

The command takes UTF-8 JSON on standard input. Use `queryweft --help` to show usage. Standard output is a JSON report with `target`, `reviewRequired`, and `findings`. Locations are JSON Pointers into the input (`~1` means slash and `~0` means tilde). Mapped entries contain the source format, whether it was defaulted, and the target settings. Review entries contain a reason code.

| Exit code | Meaning |
| --- | --- |
| 0 | Report written with no manual-review entries in scope |
| 1 | Report written with one or more manual-review entries |
| 2 | Input or arguments rejected. Read the message on standard error |

## Requirements

Node.js 22 or later and npm for the local installation. The commands above use a POSIX shell. Runtime dependencies are Node built-ins.

## Security and limitations

The command reads standard input and writes to standard output or standard error. It makes no network requests and follows no references. It accepts up to 1 MiB, reports up to 2,000 findings, and limits report locations to 512 characters.

The report covers inline declarations at the root, path, and operation levels. It lists declaration locations without merging inheritance or overrides, and it flags reference sites without checking their targets. It does not convert the document, validate the entire schema, or verify the way a specific client encodes requests. Use a valid Swagger 2.0 document with unique JSON keys.

## Troubleshooting

- **Expected UTF-8 JSON** means the file could be YAML, malformed JSON, or in another encoding. Export it as UTF-8 JSON first.
- **Expected a Swagger 2.0 JSON object** means the document needs `"swagger": "2.0"` and a `paths` object.
- **Report exceeds the limit** means you can divide a large description into smaller review inputs by path. Include shared parameter declarations in your review.
- **No findings** means no matching declarations or reference sites were found in scope. It does not establish that the API is ready for migration.

## Compare the actual migration

Run `queryweft --compare < pair.json` with a JSON object containing `before` (Swagger 2.0 document) and `after` (OpenAPI 3.0.x document). The input envelope remains limited to 1 MiB. The report compares existing inline query-array parameters by exact path, HTTP method and parameter name, including path-level parameters overridden at operation level. It detects the common default change from comma-separated to repeated query keys. Findings classify match, changed or review. Missing target declarations are changed; unresolved references, duplicate query names, unsupported formats, non-inline target schemas or an enabled/non-boolean allowReserved require review. A match covers style and explode only, not full URI encoding, schema compatibility or client behavior. No external references are resolved. A clean result is limited to this scope, not proof of whole API compatibility. Output contains local JSON pointers, so review it before sharing.

References: https://swagger.io/specification/v2/ and https://spec.openapis.org/oas/v3.0.4.html.


## Installation and support

Install the included .tgz archive using `npm install --offline --ignore-scripts ./queryweft-0.1.0.tgz` from a fresh local project (Node.js 22+). Use the included archive and `npx --no-install` to avoid downloading a different version.

```sh
npx --no-install queryweft < swagger.json
```

Use synthetic or redacted inputs in bug reports. Optional support: https://buymeacoffee.com/eztoolgo (no entitlement or subscription).

## Download and run

Use the versioned download ZIP attached to the corresponding release. Extract the complete archive and open index.html for the local interface and setup steps. No account or subscription is required.
