
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import TasksPage from './TasksPage';
import { api } from '../../services/api';

vi.mock('../../services/api', () => ({
  api: vi.fn()
}));

const mockTasks = [
  {
    _id: 'task-1',
    title: 'Build landing page',
    description: 'Create the website landing page',
    status: 'To do',
    priority: 'High',
    project: 'project-1',
    assignee: { _id: 'user-1', name: 'John Doe' },
    comments: []
  },
  {
    _id: 'task-2',
    title: 'Fix login bug',
    description: 'Resolve authentication issue',
    status: 'In progress',
    priority: 'Urgent',
    project: 'project-1',
    comments: []
  },
  {
    _id: 'task-3',
    title: 'Prepare monthly report',
    description: 'Create monthly analytics report',
    status: 'Done',
    priority: 'Low',
    project: 'project-2',
    comments: []
  }
];

const mockProjects = [
  { _id: 'project-1', name: 'Website Redesign' },
  { _id: 'project-2', name: 'Analytics Platform' }
];

async function renderTasksPage(props = {}) {
  render(
    <TasksPage
      onCreate={vi.fn()}
      onEdit={vi.fn()}
      workspaceRole="member"
      {...props}
    />
  );

  await screen.findByText('Build landing page');
}

describe('TasksPage', () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();

    vi.mocked(api).mockImplementation(async (path) => {
      if (path.startsWith('/tasks')) return { tasks: mockTasks };
      if (path === '/projects') return { projects: mockProjects };
      return {};
    });
  });

  it('loads and displays tasks', async () => {
    await renderTasksPage();

    expect(screen.getByText('Build landing page')).toBeInTheDocument();
    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
    expect(screen.getByText('Prepare monthly report')).toBeInTheDocument();
    expect(screen.getByText('Showing 3 of 3 tasks')).toBeInTheDocument();
  });

  it('filters tasks using the search field', async () => {
    await renderTasksPage();

    fireEvent.change(screen.getByPlaceholderText('Find a task…'), {
      target: { value: 'login' }
    });

    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
    expect(screen.queryByText('Build landing page')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 3 tasks')).toBeInTheDocument();
  });

  it('filters tasks by priority', async () => {
    await renderTasksPage();

    fireEvent.change(screen.getAllByRole('combobox')[0], {
      target: { value: 'Urgent' }
    });

    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
    expect(screen.queryByText('Build landing page')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 3 tasks')).toBeInTheDocument();
  });

  it('filters tasks by status', async () => {
    await renderTasksPage();

    fireEvent.change(screen.getAllByRole('combobox')[1], {
      target: { value: 'Done' }
    });

    expect(screen.getByText('Prepare monthly report')).toBeInTheDocument();
    expect(screen.queryByText('Fix login bug')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 3 tasks')).toBeInTheDocument();
  });

  it('filters tasks by assignee', async () => {
    await renderTasksPage();

    fireEvent.change(screen.getAllByRole('combobox')[2], {
      target: { value: 'Unassigned' }
    });

    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
    expect(screen.getByText('Prepare monthly report')).toBeInTheDocument();
    expect(screen.queryByText('Build landing page')).not.toBeInTheDocument();
  });

  it('clears active filters', async () => {
    await renderTasksPage();

    fireEvent.change(screen.getByPlaceholderText('Find a task…'), {
      target: { value: 'login' }
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(screen.getByText('Build landing page')).toBeInTheDocument();
    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
    expect(screen.getByText('Showing 3 of 3 tasks')).toBeInTheDocument();
  });

  it('switches between board and list views', async () => {
    await renderTasksPage();

    fireEvent.click(screen.getByRole('button', { name: /List/i }));

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getAllByText('Website Redesign')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: /Board/i }));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('calls onCreate when New task is clicked', async () => {
    const onCreate = vi.fn();

    await renderTasksPage({ onCreate });

    fireEvent.click(screen.getByRole('button', { name: /New task/i }));

    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('calls onEdit when a task is clicked', async () => {
    const onEdit = vi.fn();

    await renderTasksPage({ onEdit });

    fireEvent.click(screen.getByText('Build landing page'));

    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: 'task-1',
        title: 'Build landing page'
      })
    );
  });

  it('allows owners to delete tasks after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    await renderTasksPage({ workspaceRole: 'owner' });

    fireEvent.click(screen.getAllByTitle('Delete task')[0]);

    await waitFor(() => {
      expect(api).toHaveBeenCalledWith('/tasks/task-1', {
        method: 'DELETE'
      });
    });

    expect(screen.queryByText('Build landing page')).not.toBeInTheDocument();
  });

  it('does not show delete controls to regular members', async () => {
    await renderTasksPage({ workspaceRole: 'member' });

    expect(screen.queryByTitle('Delete task')).not.toBeInTheDocument();
  });
});
