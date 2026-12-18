import { useState } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import type { Message } from '@/entities/message';
import type { Conversation } from '@/entities/conversation';
import { Avatar, Modal } from '@/shared/ui';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
function stamp(value: string) {
  return <time dateTime={value}>{date.format(new Date(value))}</time>;
}
type Props = { message: Message; members: Conversation['users'] };
export function MessageStatus({ message, members }: Props) {
  const [open, setOpen] = useState(false);
  const receipts = message.receipts ?? [];
  const read = receipts.filter((r) => r.readAt).length;
  const delivered = receipts.filter((r) => r.deliveredAt).length;
  const count = read || delivered;
  const state = read ? 'Read' : delivered ? 'Delivered' : 'Sent';
  const label =
    count && receipts.length > 1 ? state + ' ' + count + '/' + receipts.length : state;
  const Icon = delivered ? CheckCheck : Check;
  return (
    <>
      <button
        type="button"
        className="receipt"
        aria-label={'Message info, ' + label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon aria-hidden size={16} strokeWidth={read ? 3 : 2} />
        {label}
      </button>
      {open && (
        <Modal title="Message info" close={() => setOpen(false)}>
          <div className="receipt-summary">
            <p>{message.content}</p>
            Sent {stamp(message.createdAt)}
          </div>
          {receipts.length === 0 ? (
            <p>Delivery and read details are unavailable for this message.</p>
          ) : (
            <>
              <p className="receipt-totals">
                {read} of {receipts.length} read · {delivered} of {receipts.length} delivered
              </p>
              <ul className="receipt-list">
                {receipts.map((r) => {
                  const member = members.find((person) => person._id === r.userId);
                  const name = member?.fullname ?? member?.username ?? 'Former member';
                  return (
                    <li key={r.userId} className="row">
                      <Avatar name={name} photo={member?.profileImage?.secure_url} />
                      <div className="min-w-0">
                        <strong>{name}</strong>
                        {r.readAt && <div className="receipt-read">Read {stamp(r.readAt)}</div>}
                        <div>
                          {r.deliveredAt ? (
                            <>Delivered {stamp(r.deliveredAt)}</>
                          ) : (
                            'Waiting for delivery'
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
