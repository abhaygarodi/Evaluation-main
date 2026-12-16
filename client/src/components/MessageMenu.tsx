import { EllipsisVertical } from 'lucide-react';
import { MdDelete } from 'react-icons/md';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu';

/**
 * The options button beside a bubble: always shown on a phone, on hover or keyboard focus on a computer.
 * Not modal, so the dialog it opens can take the focus.
 */
export const MessageMenu = ({ mine, onDelete }: { mine: boolean; onDelete: () => void }) => (
	<DropdownMenu modal={false}>
		<DropdownMenuTrigger asChild>
			<button
				type='button'
				aria-label='Message options'
				title='Message options'
				className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 transition-opacity hover:bg-gray-200 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100 md:data-[state=open]:opacity-100'
			>
				<EllipsisVertical size={16} />
			</button>
		</DropdownMenuTrigger>
		{/* z-[150]: above the open chat, which is a z-[100] layer on a phone (dialogs are z-[200]) */}
		<DropdownMenuContent side='bottom' align={mine ? 'end' : 'start'} className='z-[150] w-40 rounded-xl border-gray-200 p-1.5 shadow-lg'>
			<DropdownMenuItem onSelect={onDelete} className='cursor-pointer gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-gray-700 focus:bg-purple-50 focus:text-purple-800'>
				<MdDelete size={18} className='text-purple-600' />
				Delete
			</DropdownMenuItem>
		</DropdownMenuContent>
	</DropdownMenu>
);
