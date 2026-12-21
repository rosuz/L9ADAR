
function parseList(value) {
  if (!value) {
    return [];
  }

  const splited = String(value).split(',');
  const trimmed = [];

  for (let i = 0; i < splited.length; i++) {
    const item = splited[i].trim();
    if (item !== '') {
      trimmed.push(item);
    }
  }

  return trimmed;
}

function positiveInt(value, fallback) {
  let num =  Number(value);
  if (Number.isInteger(num) && num > 0)
    return num;
  return fallback;
}

module.exports = { parseList, positiveInt };
