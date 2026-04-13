export interface SevDeskExportJob {
  readonly id: string;
  readonly objectName: string;
  readonly status: string;
}

export interface SevDeskDownloadInfo {
  readonly hash: string;
  readonly url: string;
}
