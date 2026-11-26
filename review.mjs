const styles = new Map([
  ['csv', { style: 'form', explode: false }],
  ['multi', { style: 'form', explode: true }],
  ['ssv', { style: 'spaceDelimited', explode: false }],
  ['pipes', { style: 'pipeDelimited', explode: false }],
]);

const methods = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function token(key) {
  if (key.length > 512) throw new Error('A report location would exceed 512 characters.');
  return key.replaceAll('~', '~0').replaceAll('/', '~1');
}

export function review(document) {
  if (!object(document) || document.swagger !== '2.0' || !object(document.paths)) {
    throw new Error('Expected a Swagger 2.0 JSON object with a paths object.');
  }

  const findings = [];
  let reviewRequired = false;

  function add(pointer, finding) {
    if (findings.length >= 2000 || pointer.length > 512) {
      throw new Error('Report exceeds 2,000 findings or a 512-character location.');
    }
    findings.push({ pointer, ...finding });
    reviewRequired ||= finding.status === 'review';
  }

  function parameter(value, pointer) {
    if (!object(value)) throw new Error('Expected a parameter object.');
    if (Object.hasOwn(value, '$ref')) {
      add(pointer, { status: 'review', reason: 'parameter-reference' });
      return;
    }
    if (value.in !== 'query' || value.type !== 'array') return;
    const defaulted = !Object.hasOwn(value, 'collectionFormat');
    const format = defaulted ? 'csv' : value.collectionFormat;
    if (styles.has(format)) {
      add(pointer, { status: 'mapped', format, defaulted, openapi30: { ...styles.get(format) } });
    } else {
      add(pointer, { status: 'review', reason: format === 'tsv' ? 'tab-delimited' : 'unknown-format' });
    }
  }

  function parameters(container, pointer) {
    if (!Object.hasOwn(container, 'parameters')) return;
    if (!Array.isArray(container.parameters)) throw new Error('Expected a parameters array.');
    container.parameters.forEach((value, index) => parameter(value, `${pointer}/parameters/${index}`));
  }

  if (Object.hasOwn(document, 'parameters')) {
    if (!object(document.parameters)) throw new Error('Expected a top-level parameters object.');
    for (const [key, value] of Object.entries(document.parameters)) {
      parameter(value, `/parameters/${token(key)}`);
    }
  }
  for (const [path, item] of Object.entries(document.paths)) {
    if (!path.startsWith('/')) continue;
    if (!object(item)) throw new Error('Expected a path item object.');
    const pointer = `/paths/${token(path)}`;
    if (Object.hasOwn(item, '$ref')) {
      add(pointer, { status: 'review', reason: 'path-reference' });
    }
    parameters(item, pointer);
    for (const method of methods) {
      if (!Object.hasOwn(item, method)) continue;
      if (!object(item[method])) throw new Error('Expected an operation object.');
      parameters(item[method], `${pointer}/${method}`);
    }
  }
  return { target: '3.0.4', reviewRequired, findings };
}
