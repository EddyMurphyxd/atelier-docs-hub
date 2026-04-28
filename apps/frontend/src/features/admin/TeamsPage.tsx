import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addMember, createTeam, listTeamMembers, listTeams, removeMember } from './api';
import { PageHeader } from '../../shared/components/PageHeader';
import { Modal } from '../../shared/components/Modal';
import { CenteredPage } from '../../shared/components/CenteredPage';
import type { Team } from '../../shared/types';

export function TeamsPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activeTeam, setActiveTeam] = useState<Team | null>(null);
  const [memberInput, setMemberInput] = useState('');

  const teamsQ = useQuery({ queryKey: ['admin', 'teams'], queryFn: () => listTeams() });

  const membersQ = useQuery({
    queryKey: ['admin', 'teams', activeTeam?.id, 'members'],
    queryFn: () => listTeamMembers(activeTeam!.id),
    enabled: !!activeTeam,
  });

  const createMut = useMutation({
    mutationFn: () => createTeam(name, description || undefined),
    onSuccess: () => {
      setName('');
      setDescription('');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['admin', 'teams'] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Could not create team.'),
  });

  const addMut = useMutation({
    mutationFn: ({ teamId, email }: { teamId: string; email: string }) =>
      addMember(teamId, email),
    onSuccess: (_data, vars) => {
      setMemberInput('');
      qc.invalidateQueries({ queryKey: ['admin', 'teams'] });
      qc.invalidateQueries({ queryKey: ['admin', 'teams', vars.teamId, 'members'] });
    },
  });

  const removeMut = useMutation({
    mutationFn: ({ teamId, email }: { teamId: string; email: string }) =>
      removeMember(teamId, email),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['admin', 'teams'] });
      qc.invalidateQueries({ queryKey: ['admin', 'teams', vars.teamId, 'members'] });
    },
  });

  return (
    <CenteredPage>
    <div className="py-8">
      <PageHeader
        eyebrow="Administration"
        title="Teams"
        description="Group people so default sharing reaches the right audience."
        actions={
          <button onClick={() => setModalOpen(true)} className="btn-primary">
            Create team
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
        {teamsQ.data?.items.map((t) => (
          <div key={t.id} className="card">
            <h3 className="font-serif text-xl text-ink mb-1">{t.name}</h3>
            {t.description && <p className="text-sm text-ink-muted mb-4">{t.description}</p>}
            <div className="text-xs text-ink-faint mb-6">
              {t.memberCount ?? 0} {t.memberCount === 1 ? 'member' : 'members'}
            </div>
            <button onClick={() => setActiveTeam(t)} className="btn-ghost border border-line rounded-md w-full py-2">
              Manage members
            </button>
          </div>
        ))}
        {teamsQ.isSuccess && teamsQ.data.items.length === 0 && (
          <p className="text-ink-muted text-sm col-span-full">No teams yet.</p>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setError(null);
        }}
        title="Create team"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="btn-ghost">
              Cancel
            </button>
            <button onClick={() => createMut.mutate()} disabled={!name || createMut.isPending} className="btn-primary">
              {createMut.isPending ? 'Creating…' : 'Create'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <label className="label block mb-2">Team name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label block mb-2">Description</label>
            <textarea
              className="input min-h-[80px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-terracotta">{error}</p>}
        </div>
      </Modal>

      <Modal
        open={!!activeTeam}
        onClose={() => { setActiveTeam(null); setMemberInput(''); }}
        title={activeTeam ? `Manage ${activeTeam.name}` : ''}
        footer={
          <button onClick={() => { setActiveTeam(null); setMemberInput(''); }} className="btn-ghost">
            Done
          </button>
        }
      >
        {activeTeam && (
          <div className="space-y-6">
            <div>
              <label className="label block mb-2">Add member by email</label>
              <div className="flex gap-2">
                <input
                  className="input"
                  type="email"
                  placeholder="user@example.com"
                  value={memberInput}
                  onChange={(e) => setMemberInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && memberInput.trim())
                      addMut.mutate({ teamId: activeTeam.id, email: memberInput.trim() });
                  }}
                />
                <button
                  onClick={() =>
                    memberInput && addMut.mutate({ teamId: activeTeam.id, email: memberInput.trim() })
                  }
                  disabled={!memberInput.trim() || addMut.isPending}
                  className="btn-primary"
                >
                  Add
                </button>
              </div>
            </div>

            <div>
              <div className="label mb-2">Members</div>
              {membersQ.isLoading && <p className="text-xs text-ink-muted">Loading…</p>}
              {membersQ.isSuccess && membersQ.data.length === 0 && (
                <p className="text-xs text-ink-muted">No members yet.</p>
              )}
              <ul className="space-y-1">
                {membersQ.data?.map((email) => (
                  <li key={email} className="flex items-center justify-between py-1.5 border-b border-line last:border-0">
                    <span className="text-sm text-ink">{email}</span>
                    <button
                      type="button"
                      title="Remove member"
                      onClick={() => removeMut.mutate({ teamId: activeTeam.id, email })}
                      disabled={removeMut.isPending}
                      className="text-ink-faint hover:text-terracotta transition-colors disabled:opacity-40 ml-2"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
    </CenteredPage>
  );
}
