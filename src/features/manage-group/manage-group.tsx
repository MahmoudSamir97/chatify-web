import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { changeGroup, chats, type Change, type Conversation } from '@/entities/conversation';
import { FindUser } from '@/entities/user';
import { Field, Avatar, Button, ErrorText, Modal, PhotoInput } from '@/shared/ui';

export function ManageGroup({
  chat,
  userId,
  close,
  leave,
}: {
  chat: Conversation;
  userId: string;
  close: () => void;
  leave: () => void;
}) {
  const client = useQueryClient();
  const admin = chat.groupAdmin?._id === userId;
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState(chat.chatName);
  const [confirm, setConfirm] = useState(false);
  const edit = useMutation({
    mutationFn: (action: Change) => changeGroup(chat._id, action),
    onSuccess: async (_, action) => {
      if (
        action.action === 'delete-group' ||
        (action.action === 'remove-user' && action.userId === userId)
      ) {
        leave();
        client.removeQueries({ queryKey: ['messages', userId, chat._id] });
      }
      await client.invalidateQueries({ queryKey: chats(userId).queryKey });
    },
  });
  const danger = admin ? 'Delete group' : 'Leave group';
  return (
    <Modal title="Group details" close={close}>
      <fieldset disabled={edit.isPending} className="stack">
        <form
          noValidate
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!name.trim() || name.trim() === chat.chatName || edit.isPending) return;
            edit.mutate({ action: 'rename-group', chatName: name.trim() });
          }}
        >
          <Field
            label="Group name"
            onBlur={() => setSubmitted(true)}
            required
            value={name}
            error={submitted && !name.trim() ? 'Enter a group name.' : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" disabled={name.trim() === chat.chatName}>
            Rename group
          </Button>
        </form>
        <PhotoInput
          label="Change group photo"
          onFile={(photo) => edit.mutate({ action: 'update-image', photo })}
        />
        <h3>Members ({chat.users.length})</h3>
        {chat.users.map((person) => (
          <div className="row person" key={person._id}>
            <Avatar name={person.username} photo={person.profileImage?.secure_url} />
            <span>{person.username}</span>
            {person._id === chat.groupAdmin?._id ? (
              <small className="ml-auto">Admin</small>
            ) : (
              admin && (
                <button
                  className="link ml-auto"
                  aria-label={'Remove ' + person.username}
                  onClick={() => edit.mutate({ action: 'remove-user', userId: person._id })}
                >
                  Remove
                </button>
              )
            )}
          </div>
        ))}
        {admin && (
          <FindUser
            exclude={chat.users.map((person) => person._id)}
            choose={(person) => edit.mutate({ action: 'add-user', userId: person._id })}
          />
        )}
        <ErrorText error={edit.error} />
        {edit.isSuccess && <p role="status">Group updated.</p>}
        {confirm ? (
          <>
            <p>
              {admin
                ? 'Delete all messages for everyone? This cannot be undone.'
                : 'Leave this conversation?'}
            </p>
            <div className="row">
              <Button
                className="danger"
                onClick={() =>
                  edit.mutate(
                    admin ? { action: 'delete-group' } : { action: 'remove-user', userId },
                  )
                }
              >
                Confirm {danger.toLowerCase()}
              </Button>
              <button onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </>
        ) : (
          <button className="error" onClick={() => setConfirm(true)}>
            {danger}
          </button>
        )}
      </fieldset>
    </Modal>
  );
}
