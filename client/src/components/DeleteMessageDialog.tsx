import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog';
import type { DeleteScope, Message } from '~/types';

interface DeleteMessageDialogProps {
	/** the message to delete; null keeps the dialog closed */
	message: Message | null;
	/** the sender, within the time limit: "Delete for everyone" is offered */
	forEveryone: boolean;
	onClose: () => void;
	onDelete: (id: string, scope: DeleteScope) => Promise<boolean>;
}

/** Asks how to delete a message. The buttons are disabled while the server answers, so a double click deletes once */
export const DeleteMessageDialog = ({ message, forEveryone, onClose, onDelete }: DeleteMessageDialogProps) => {
	const [busy, setBusy] = useState(false);

	const run = async (scope: DeleteScope) => {
		if (!message) return;
		setBusy(true);
		const done = await onDelete(message._id, scope);
		setBusy(false);
		if (done) onClose();
	};

	return (
		<Dialog open={!!message} onOpenChange={(open) => !open && !busy && onClose()}>
			<DialogContent className='max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-sm'>
				<DialogTitle>Delete message?</DialogTitle>
				<DialogDescription className='text-gray-500'>
					{forEveryone ? 'Delete it for everyone in this chat, or only for you.' : 'It will be deleted for you only. The other person will still see it.'}
				</DialogDescription>
				<div className='flex flex-col gap-2'>
					{forEveryone && (
						<Button disabled={busy} onClick={() => run('everyone')}>
							Delete for everyone
						</Button>
					)}
					<Button variant='outline' disabled={busy} onClick={() => run('me')} className='border-purple-200 text-[#641368] hover:bg-purple-50 hover:text-[#641368]'>
						Delete for me
					</Button>
					<Button variant='ghost' disabled={busy} onClick={onClose}>
						Cancel
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
};
