import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { CollaboratorRole } from '../../common/enums/collaborator-role.enum';
import { User } from '../../users/entities/user.entity';
import { Project } from './project.entity';

@Entity('project_collaborators')
@Unique(['projectId', 'userId'])
export class ProjectCollaborator {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, (project) => project.collaborators, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, (user) => user.collaborations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    type: 'enum',
    enum: CollaboratorRole,
    default: CollaboratorRole.EDITOR,
  })
  role: CollaboratorRole;

  @CreateDateColumn({ name: 'joined_at' })
  joinedAt: Date;
}
