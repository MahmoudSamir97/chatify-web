import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { createGroup, type Conversation } from '@/entities/conversation';
import { FindUser, type Person } from '@/entities/user';
import { Field, Modal, ErrorText, Button, PhotoInput } from '@/shared/ui';

export function CreateGroup({
  open,
  close,
}: {
  open: (chat: Conversation) => void;
  close: () => void;
}) {
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [photo, setPhoto] = useState<File>();
  const create = useMutation({ mutationFn: createGroup, onSuccess: open });
  const ids = people.map((user) => user._id);
  return (
    <Modal title="New group" close={close}>
      <form
        noValidate
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (!name.trim() || ids.length < 2 || create.isPending) return;
          create.mutate({ groupName: name.trim(), users: ids, photo });
        }}
      >
        <Field
          label="Group name"
          required
          onBlur={() => setTouched(true)}
          error={(submitted || touched) && !name.trim() ? 'Enter a group name.' : undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <PhotoInput label="Group photo (optional)" onFile={setPhoto} />
        {!submitted && ids.length < 2 && <p>Add at least two other people.</p>}
        <div className="flex flex-wrap gap-2">
          {people.map((user) => (
            <button
              type="button"
              key={user._id}
              className="chip row"
              onClick={() => setPeople(people.filter((person) => person._id !== user._id))}
            >
              {user.username} <X size={15} />
            </button>
          ))}
        </div>
        <FindUser
          error={submitted && ids.length < 2 ? 'Select at least two other people.' : undefined}
          exclude={ids}
          choose={(person) => setPeople([...people, person])}
        />
        <ErrorText error={create.error} />
        <Button type="submit" disabled={create.isPending}>
          Create group
        </Button>
      </form>
    </Modal>
  );
}
