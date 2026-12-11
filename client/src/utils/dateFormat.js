/**
 * Formats an ISO date string (YYYY-MM-DD or range "YYYY-MM-DD to YYYY-MM-DD") to DD/MM/YYYY.
 */
export const formatDDMMYYYY = (val) => {
  if (!val) return '';
  const str = String(val).trim();
  if (str.includes(' to ')) {
    return str
      .split(' to ')
      .map((part) => formatDDMMYYYY(part))
      .join(' to ');
  }
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
  return str;
};
