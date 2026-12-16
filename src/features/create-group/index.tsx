import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { createGroup, type Conversation } from '@/entities/conversation';
import { FindUser, type Person } from '@/entities/user';
import { Modal, ErrorText, Button, PhotoInput } from '@/shared/ui';

export function CreateGroup({
  open,
  close,
}: {
  open: (chat: Conversation) => void;
  close: () => void;
}) {
  const [name, setName] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [photo, setPhoto] = useState<File>();
  const create = useMutation({ mutationFn: createGroup, onSuccess: open });
  const ids = people.map((user) => user._id);
  return (
    <Modal title="New group" close={close}>
      <label>
        Group name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <PhotoInput label="Group photo (optional)" onFile={setPhoto} />
      <p>Add at least two other people.</p>
      <div className="flex flex-wrap gap-2">
        {people.map((user) => (
          <button
            key={user._id}
            className="chip row"
            onClick={() => setPeople(people.filter((person) => person._id !== user._id))}
          >
            {user.username} <X size={15} />
          </button>
        ))}
      </div>
      <FindUser exclude={ids} choose={(person) => setPeople([...people, person])} />
      <ErrorText error={create.error} />
      <Button
        disabled={!name.trim() || ids.length < 2 || create.isPending}
        onClick={() => create.mutate({ groupName: name.trim(), users: ids, photo })}
      >
        Create group
      </Button>
    </Modal>
  );
}
