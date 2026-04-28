import { Modal } from './Modal';
import { ContentPreview } from '../../features/content/ContentPreview';
import type { Content, PreviewUrl } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  content: Content;
  preview: PreviewUrl | undefined;
}

export function FullSizePreviewModal({ open, onClose, content, preview }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={content.title}
      sizeClass="max-w-screen-xl"
    >
      <div className="max-h-[75vh] overflow-auto">
        <ContentPreview content={content} preview={preview} loading={!preview} />
      </div>
    </Modal>
  );
}
