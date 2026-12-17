export const officeExtensions = new Set(['doc', 'docx', 'xls', 'xlsx', 'xlsm', 'ppt', 'pptx']);
export function isOfficeSheet(name) {
  return /\.xls[xm]?$/i.test(name);
}

export const officeAssetsPath = '/api/dsh.workspaceExplorer/office';
export const pdfAssetsPath = '/api/dsh.workspaceExplorer/pdf';
export const previewTicketLifetime = 2 * 60 * 60 * 1000;
