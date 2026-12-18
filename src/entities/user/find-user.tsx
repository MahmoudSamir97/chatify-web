import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/http';
import { Field, Avatar, Button, ErrorText } from '@/shared/ui';

const person = z.object({
  _id: z.string(),
  username: z.string(),
  fullname: z.string(),
  profileImage: z.object({ secure_url: z.string() }).optional(),
});
export type Person = z.infer<typeof person>;
export function FindUser({
  error,
  choose,
  exclude = [],
  disabled,
}: {
  error?: string;
  choose: (user: Person) => void;
  exclude?: string[];
  disabled?: boolean;
}) {
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const results = useQuery({
    queryKey: ['users', search],
    enabled: !!search,
    queryFn: ({ signal }) =>
      request(z.array(person), { url: '/user/find', params: { search }, signal }),
  });
  const available = results.data?.filter((user) => !exclude.includes(user._id));
  return (
    <div className="stack">
      <Field
        label="Find people"
        error={error}
        type="search"
        placeholder="Username or email"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      />

      {term.trim() &&
        (results.isPending || term.trim() !== search ? (
          <p role="status">Searching…</p>
        ) : results.isError ? (
          <>
            <ErrorText error={results.error} />
            <Button onClick={() => void results.refetch()}>Retry</Button>
          </>
        ) : (
          <div className="results">
            {!available?.length && <p>No matching people</p>}
            {available?.map((user) => (
              <button
                disabled={disabled}
                className="row person"
                key={user._id}
                onClick={() => {
                  choose(user);
                  setTerm('');
                }}
                type="button"
              >
                <Avatar name={user.fullname} photo={user.profileImage?.secure_url} />
                <span>
                  {user.fullname}
                  <small>@{user.username}</small>
                </span>
              </button>
            ))}
          </div>
        ))}
    </div>
  );
}
