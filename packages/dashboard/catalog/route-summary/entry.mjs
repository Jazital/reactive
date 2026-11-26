export default function summarize({ pages, query }) {
  const search = (query.search ?? '').trim().slice(0, 120);
  const needle = search.toLowerCase();
  const type = ['static', 'dynamic'].includes(query.type) ? query.type : '';
  const rows = pages.flatMap((page, index) =>
    (!type || page.dynamic === (type === 'dynamic')) &&
    (!needle || page.route.toLowerCase().includes(needle) || page.source.toLowerCase().includes(needle)) ? [index] : []);
  return {
    text: pages.length + ' pages discovered. ' + pages.filter(page => page.dynamic).length + ' dynamic route patterns.',
    detail: search || type ? 'Showing ' + rows.length + ' of ' + pages.length + ' routes.' : '',
    fields: [
      { name: 'search', label: 'Search routes or files', value: search, placeholder: '/about' },
      { name: 'type', label: 'Route type', value: type, options: [
        { value: '', label: 'All routes' },
        { value: 'static', label: 'Static paths' },
        { value: 'dynamic', label: 'Dynamic patterns' },
      ] },
    ],
    rows,
  };
}
