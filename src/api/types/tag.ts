import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskTag extends SevDeskBaseObject {
  readonly objectName: 'Tag';
  readonly name: string;
}

export interface SevDeskTagRelation extends SevDeskBaseObject {
  readonly objectName: 'TagRelation';
  readonly tag: ModelReference;
  readonly object: ModelReference;
}
