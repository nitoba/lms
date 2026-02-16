# System Design - Learning Management System (LMS)

## Arquitetura Completa de 0 a 100 - VERSÃO 2.0

**Versão:** 2.0  
**Data:** Fevereiro 2026 =

---

## 1. VISÃO GERAL E CONTEXTO

### 1.1 Objetivos do Sistema

Um LMS moderno deve suportar:

- Gestão de cursos, conteúdos e avaliações
- Múltiplos formatos de conteúdo (vídeo, texto, quizzes, SCORM)
- Experiência personalizada para alunos
- Ferramentas de ensino para instrutores
- Analytics e relatórios para administradores
- Escalabilidade para milhares/milhões de usuários simultâneos
- Integração com ferramentas externas

### 1.2 Requisitos Funcionais Principais

**Para Alunos:**

- Navegação e busca de cursos
- Matrícula e gestão de progresso
- Consumo de conteúdo (vídeos, leituras, downloads)
- Realização de quizzes e provas
- Certificados de conclusão
- Fóruns de discussão
- Gamificação (pontos, badges, rankings)

**Para Instrutores:**

- Criação e gestão de cursos
- Upload de conteúdo multimídia
- Criação de avaliações
- Acompanhamento de alunos
- Comunicação com turmas
- Analytics de performance

**Para Administradores:**

- Gestão de usuários e permissões
- Relatórios e dashboards
- Configuração do sistema
- Billing e pagamentos
- Compliance e auditoria

### 1.3 Requisitos Não-Funcionais

- **Performance:** < 200ms de tempo de resposta, suporte a 100k usuários simultâneos
- **Disponibilidade:** 99.9% uptime (SLA)
- **Escalabilidade:** Vertical e horizontal scaling
- **Segurança:** SOC 2, GDPR, LGPD compliance
- **Acessibilidade:** WCAG 2.1 AA
- **Multi-tenancy:** Suporte a múltiplas organizações isoladas

---

## 2. ARQUITETURA DE ALTO NÍVEL

### 2.1 Padrão Arquitetural: Monolito Modular

**Decisão Arquitetural:**
Optamos por **Monolito Modular** ao invés de microserviços por:

- ✅ Simplicidade operacional (um deploy, um banco)
- ✅ Desenvolvimento mais rápido (sem overhead de rede)
- ✅ Debugging trivial (stack traces completos)
- ✅ Transações ACID nativas entre módulos
- ✅ Refactoring seguro (compilador detecta quebras)
- ✅ Preparado para extração de microserviços quando necessário

```
┌─────────────────────────────────────────────────────────────────┐
│                         CDN (CloudFlare)                        │
│                   (Static Assets, Videos)                       │
└─────────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────┼─────────────────────────────────┐
│                    Load Balancer (NGINX/ALB)                    │
└─────────────────────────────┬─────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
┌───────▼─────────┐  ┌───────▼─────────┐  ┌───────▼─────────┐
│  Web Frontend   │  │  Mobile Apps    │  │   Admin Panel   │
│   (React/Next)  │  │ (React Native)  │  │   (React/Vue)   │
└─────────────────┘  └─────────────────┘  └─────────────────┘
                              │
                              │
        ┌─────────────────────▼─────────────────────┐
        │                                            │
        │         LMS Application (Monolito)         │
        │                                            │
        │  ┌──────────────────────────────────────┐ │
        │  │         Módulos (Domains)            │ │
        │  │                                      │ │
        │  │  ┌────────┐  ┌────────┐  ┌────────┐ │ │
        │  │  │  Auth  │  │Courses │  │Progress│ │ │
        │  │  └────────┘  └────────┘  └────────┘ │ │
        │  │                                      │ │
        │  │  ┌────────┐  ┌────────┐  ┌────────┐ │ │
        │  │  │Assess- │  │ Notifi-│  │Content │ │ │
        │  │  │ ment   │  │ cation │  │        │ │ │
        │  │  └────────┘  └────────┘  └────────┘ │ │
        │  │                                      │ │
        │  └──────────────────────────────────────┘ │
        │                                            │
        │  ┌──────────────────────────────────────┐ │
        │  │      Shared Infrastructure           │ │
        │  │  - Event Bus (In-Memory)             │ │
        │  │  - Database Connection Pool          │ │
        │  │  - Cache Manager                     │ │
        │  │  - Logging & Monitoring              │ │
        │  └──────────────────────────────────────┘ │
        └────────────────────┬───────────────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
┌───────▼─────────┐  ┌───────▼─────────┐  ┌─────▼──────┐
│   PostgreSQL    │  │     Redis       │  │  RabbitMQ  │
│   (Database)    │  │  (Cache/Session)│  │  (Events)  │
│                 │  │                 │  │            │
│ Schemas:        │  └─────────────────┘  └────────────┘
│ - auth          │
│ - courses       │         ┌─────────────────┐
│ - progress      │         │   S3 / Blob     │
│ - assessment    │         │  (Media Files)  │
│ - notifications │         └─────────────────┘
└─────────────────┘
```

### 2.2 Estrutura de Módulos

Cada módulo segue o padrão de **Vertical Slice Architecture**:

```
src/modules/{module-name}/
├── domain/              # Regras de negócio, entidades
├── application/         # Casos de uso, commands, queries
├── infrastructure/      # Implementações técnicas (DB, APIs)
├── presentation/        # Controllers, routers, DTOs
└── contracts/          # Interface pública do módulo
```

**Princípios:**

1. **Isolamento**: Módulos se comunicam apenas via contratos públicos
2. **Coesão**: Cada módulo agrupa funcionalidades relacionadas
3. **Independência**: Módulo pode ser extraído para microserviço sem reescrita

### 2.3 Stack Tecnológico Simplificado

**Backend:**

- **Runtime:** Bun com TypeScript
- **Framework:** NestJs
- **ORM:** Drizzle ORM
- **Validação:** Zod

**Database:**

- **Primary:** PostgreSQL 18 (único banco de dados)
  - Schemas separados por módulo
  - JSONB para dados flexíveis
  - Full-text search nativo
  - Read replicas para escala

**Cache & Session:**

- **Redis 7:** Cache, sessões, rate limiting

**Message Queue:**

- **RabbitMQ:** Eventos assíncronos entre módulos
  - Pode ser substituído por Redis Streams para MVP

**Storage:**

- **AWS S3 / MinIO:** Arquivos de mídia
- **CloudFront / CloudFlare:** CDN

**Frontend:**

- **Framework:** React 18 / Next.js 14
- **State:** Redux Toolkit / Zustand
- **UI:** Tailwind CSS + shadcn/ui

**Mobile:**

- **React Native:** iOS e Android
- **Expo:** Development e build

**DevOps:**

- **Container:** Docker
- **Orchestration:** Docker Compose (MVP) → Kubernetes (Scale)
- **CI/CD:** GitHub Actions / GitLab CI
- **Monitoring:** Prometheus + Grafana
- **Logging:** Winston + ELK Stack (opcional)

---

## 3. ESTRUTURA DO PROJETO

### 3.1 Organização de Pastas

```
lms-platform/
├── src/
│   ├── modules/                    # Módulos de domínio
│   │   │
│   │   ├── auth/                   # Módulo de Autenticação
│   │   │   ├── domain/
│   │   │   │   ├── entities/
│   │   │   │   │   ├── User.ts
│   │   │   │   │   ├── Role.ts
│   │   │   │   │   └── Session.ts
│   │   │   │   ├── value-objects/
│   │   │   │   │   ├── Email.ts
│   │   │   │   │   └── Password.ts
│   │   │   │   ├── repositories/
│   │   │   │   │   └── IUserRepository.ts
│   │   │   │   └── events/
│   │   │   │       ├── UserRegistered.ts
│   │   │   │       └── UserLoggedIn.ts
│   │   │   ├── application/
│   │   │   │   ├── commands/
│   │   │   │   │   ├── RegisterUser/
│   │   │   │   │   │   ├── RegisterUserCommand.ts
│   │   │   │   │   │   ├── RegisterUserHandler.ts
│   │   │   │   │   │   └── RegisterUserValidator.ts
│   │   │   │   │   └── LoginUser/
│   │   │   │   ├── queries/
│   │   │   │   │   └── GetUserById/
│   │   │   │   └── services/
│   │   │   │       └── TokenService.ts
│   │   │   ├── infrastructure/
│   │   │   │   ├── repositories/
│   │   │   │   │   └── PostgresUserRepository.ts
│   │   │   │   ├── persistence/
│   │   │   │   │   └── typeorm/
│   │   │   │   │       └── entities/
│   │   │   │   └── external/
│   │   │   │       └── EmailServiceAdapter.ts
│   │   │   ├── presentation/
│   │   │   │   ├── http/
│   │   │   │   │   ├── routes.ts
│   │   │   │   │   ├── controllers/
│   │   │   │   │   │   └── AuthController.ts
│   │   │   │   │   └── middlewares/
│   │   │   │   └── dto/
│   │   │   │       ├── RegisterUserDto.ts
│   │   │   │       └── LoginDto.ts
│   │   │   ├── contracts/              # 🔑 API Pública
│   │   │   │   ├── IAuthModule.ts
│   │   │   │   ├── dto/
│   │   │   │   │   └── UserDto.ts
│   │   │   │   └── events/
│   │   │   │       └── index.ts
│   │   │   └── index.ts                # Barrel export
│   │   │
│   │   ├── courses/                # Módulo de Cursos
│   │   │   ├── domain/
│   │   │   │   ├── entities/
│   │   │   │   │   ├── Course.ts
│   │   │   │   │   ├── Module.ts
│   │   │   │   │   ├── Lesson.ts
│   │   │   │   │   └── Category.ts
│   │   │   │   ├── value-objects/
│   │   │   │   │   ├── Price.ts
│   │   │   │   │   └── Duration.ts
│   │   │   │   ├── repositories/
│   │   │   │   │   └── ICourseRepository.ts
│   │   │   │   └── events/
│   │   │   │       ├── CourseCreated.ts
│   │   │   │       └── CoursePublished.ts
│   │   │   ├── application/
│   │   │   │   ├── commands/
│   │   │   │   ├── queries/
│   │   │   │   │   └── SearchCourses/
│   │   │   │   │       ├── SearchCoursesQuery.ts
│   │   │   │   │       └── SearchCoursesHandler.ts
│   │   │   │   └── services/
│   │   │   ├── infrastructure/
│   │   │   ├── presentation/
│   │   │   ├── contracts/
│   │   │   └── index.ts
│   │   │
│   │   ├── progress/               # Módulo de Progresso
│   │   │   ├── domain/
│   │   │   │   ├── entities/
│   │   │   │   │   ├── Enrollment.ts
│   │   │   │   │   └── LessonProgress.ts
│   │   │   │   └── events/
│   │   │   ├── application/
│   │   │   ├── infrastructure/
│   │   │   ├── presentation/
│   │   │   ├── contracts/
│   │   │   └── index.ts
│   │   │
│   │   ├── assessment/             # Módulo de Avaliações
│   │   │   ├── domain/
│   │   │   │   ├── entities/
│   │   │   │   │   ├── Assessment.ts
│   │   │   │   │   ├── Question.ts
│   │   │   │   │   └── Attempt.ts
│   │   │   │   └── events/
│   │   │   ├── application/
│   │   │   ├── infrastructure/
│   │   │   ├── presentation/
│   │   │   ├── contracts/
│   │   │   └── index.ts
│   │   │
│   │   ├── content/                # Módulo de Conteúdo
│   │   │   ├── domain/
│   │   │   ├── application/
│   │   │   ├── infrastructure/
│   │   │   ├── presentation/
│   │   │   ├── contracts/
│   │   │   └── index.ts
│   │   │
│   │   └── notifications/          # Módulo de Notificações
│   │       ├── domain/
│   │       ├── application/
│   │       ├── infrastructure/
│   │       ├── presentation/
│   │       ├── contracts/
│   │       └── index.ts
│   │
│   ├── shared/                     # Código compartilhado
│   │   ├── domain/
│   │   │   ├── Entity.ts
│   │   │   ├── ValueObject.ts
│   │   │   ├── AggregateRoot.ts
│   │   │   └── DomainEvent.ts
│   │   ├── application/
│   │   │   ├── ICommand.ts
│   │   │   ├── IQuery.ts
│   │   │   ├── ICommandHandler.ts
│   │   │   ├── IQueryHandler.ts
│   │   │   └── Result.ts
│   │   ├── infrastructure/
│   │   │   ├── database/
│   │   │   │   ├── Database.ts
│   │   │   │   ├── UnitOfWork.ts
│   │   │   │   └── Transaction.ts
│   │   │   ├── cache/
│   │   │   │   ├── ICache.ts
│   │   │   │   └── RedisCache.ts
│   │   │   ├── event-bus/
│   │   │   │   ├── IEventBus.ts
│   │   │   │   ├── InMemoryEventBus.ts
│   │   │   │   └── RabbitMQEventBus.ts
│   │   │   ├── logger/
│   │   │   │   └── Logger.ts
│   │   │   └── storage/
│   │   │       ├── IStorage.ts
│   │   │       └── S3Storage.ts
│   │   └── utils/
│   │       ├── DateUtils.ts
│   │       ├── StringUtils.ts
│   │       └── Validators.ts
│   │
│   ├── api/                        # Camada de API
│   │   ├── routes/
│   │   │   └── index.ts            # Agregação de rotas
│   │   ├── middleware/
│   │   │   ├── authentication.ts
│   │   │   ├── authorization.ts
│   │   │   ├── errorHandler.ts
│   │   │   ├── rateLimiter.ts
│   │   │   └── requestLogger.ts
│   │   └── config/
│   │       └── swagger.ts
│   │
│   ├── config/                     # Configurações
│   │   ├── database.ts
│   │   ├── redis.ts
│   │   ├── rabbitmq.ts
│   │   └── env.ts
│   │
│   ├── bootstrap.ts                # Inicialização
│   └── server.ts                   # Entry point
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── architecture/               # Testes de fronteiras
│       └── module-boundaries.test.ts
│
├── migrations/                     # Database migrations
├── scripts/                        # Scripts utilitários
├── docs/                          # Documentação
│   ├── adr/                       # Architecture Decision Records
│   └── modules/                   # Docs por módulo
│
├── .env.example
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
└── README.md
```

---

## 4. DETALHAMENTO DOS MÓDULOS

### 4.1 Módulo AUTH (Autenticação e Autorização)

**Responsabilidades:**

- Registro e login de usuários
- Autenticação (JWT, Session)
- Autorização (RBAC - Role-Based Access Control)
- SSO (Single Sign-On) - SAML, OpenID Connect
- MFA (Multi-Factor Authentication)
- Gestão de sessões
- Recuperação de senha

**Schema PostgreSQL:**

```sql
CREATE SCHEMA IF NOT EXISTS auth;

-- Usuários
CREATE TABLE auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email_verified BOOLEAN DEFAULT FALSE,
    mfa_enabled BOOLEAN DEFAULT FALSE,
    mfa_secret VARCHAR(255),
    status VARCHAR(20) DEFAULT 'active', -- active, suspended, deleted
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    last_login_at TIMESTAMP
);

-- Perfis de usuário
CREATE TABLE auth.user_profiles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    bio TEXT,
    avatar_url VARCHAR(500),
    phone VARCHAR(20),
    date_of_birth DATE,
    country VARCHAR(2),
    timezone VARCHAR(50) DEFAULT 'America/Sao_Paulo',
    language VARCHAR(10) DEFAULT 'pt-BR',
    preferences JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Roles (papéis)
CREATE TABLE auth.roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    permissions JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Relacionamento usuário-role
CREATE TABLE auth.user_roles (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    role_id UUID REFERENCES auth.roles(id) ON DELETE CASCADE,
    tenant_id UUID, -- Para multi-tenancy
    granted_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id, COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'))
);

-- Sessões
CREATE TABLE auth.sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Password reset tokens
CREATE TABLE auth.password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Audit log
CREATE TABLE auth.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id UUID,
    ip_address INET,
    user_agent TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_users_email ON auth.users(email);
CREATE INDEX idx_users_status ON auth.users(status) WHERE status = 'active';
CREATE INDEX idx_sessions_user ON auth.sessions(user_id, expires_at);
CREATE INDEX idx_sessions_token ON auth.sessions(token_hash);
CREATE INDEX idx_audit_logs_user ON auth.audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON auth.audit_logs(action, created_at DESC);
```

**APIs REST:**

```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/refresh
POST   /api/auth/forgot-password
POST   /api/auth/reset-password
POST   /api/auth/verify-email
POST   /api/auth/resend-verification
POST   /api/auth/mfa/enable
POST   /api/auth/mfa/verify
POST   /api/auth/mfa/disable
GET    /api/auth/me
PUT    /api/auth/me
PUT    /api/auth/me/password
```

**Contrato Público:**

```typescript
// src/modules/auth/contracts/IAuthModule.ts
export interface UserDto {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  emailVerified: boolean;
  roles: string[];
}

export interface IAuthModule {
  // Authentication
  validateToken(
    token: string,
  ): Promise<Result<{ userId: string; roles: string[] }>>;

  // User queries
  getUserById(userId: string): Promise<Result<UserDto>>;
  getUserByEmail(email: string): Promise<Result<UserDto>>;
  userExists(userId: string): Promise<boolean>;

  // Authorization
  hasPermission(userId: string, permission: string): Promise<boolean>;
  hasRole(userId: string, role: string): Promise<boolean>;
}
```

**Eventos de Domínio:**

```typescript
export class UserRegistered extends DomainEvent {
  constructor(
    public readonly userId: string,
    public readonly email: string,
    public readonly registeredAt: Date,
  ) {
    super();
  }
}

export class UserLoggedIn extends DomainEvent {
  constructor(
    public readonly userId: string,
    public readonly ipAddress: string,
    public readonly userAgent: string,
  ) {
    super();
  }
}

export class PasswordResetRequested extends DomainEvent {
  constructor(
    public readonly userId: string,
    public readonly email: string,
  ) {
    super();
  }
}
```

---

### 4.2 Módulo COURSES (Catálogo de Cursos)

**Responsabilidades:**

- Gestão do catálogo de cursos
- Estrutura de cursos (módulos e lições)
- Categorização e tags
- Busca full-text de cursos
- Pré-requisitos
- Pricing e disponibilidade

**Schema PostgreSQL:**

```sql
CREATE SCHEMA IF NOT EXISTS courses;

-- Categorias
CREATE TABLE courses.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    parent_id UUID REFERENCES courses.categories(id),
    description TEXT,
    icon VARCHAR(50),
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Cursos
CREATE TABLE courses.courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instructor_id UUID NOT NULL, -- FK lógica para auth.users
    category_id UUID REFERENCES courses.categories(id),
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    short_description TEXT,
    description TEXT,
    thumbnail_url VARCHAR(500),
    preview_video_url VARCHAR(500),
    level VARCHAR(20) CHECK (level IN ('beginner', 'intermediate', 'advanced')),
    language VARCHAR(10) DEFAULT 'pt-BR',

    -- Pricing
    price DECIMAL(10,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'BRL',
    discount_price DECIMAL(10,2),

    -- Status
    status VARCHAR(20) DEFAULT 'draft', -- draft, published, archived
    is_published BOOLEAN DEFAULT FALSE,
    published_at TIMESTAMP,

    -- Metadata
    duration_minutes INTEGER,
    total_lessons INTEGER DEFAULT 0,
    rating DECIMAL(3,2) DEFAULT 0,
    total_reviews INTEGER DEFAULT 0,
    total_enrollments INTEGER DEFAULT 0,
    max_students INTEGER, -- Limite de vagas

    -- Full-text search
    search_vector tsvector,

    -- JSONB para flexibilidade
    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Módulos do curso
CREATE TABLE courses.modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID REFERENCES courses.courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    order_index INTEGER NOT NULL,
    duration_minutes INTEGER,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Lições
CREATE TABLE courses.lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    module_id UUID REFERENCES courses.modules(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    content_type VARCHAR(50), -- video, text, quiz, assignment, scorm, pdf
    content_url VARCHAR(500),
    duration_minutes INTEGER,
    order_index INTEGER NOT NULL,
    is_preview BOOLEAN DEFAULT FALSE, -- Lição disponível sem matrícula

    -- JSONB para metadata específica por tipo
    metadata JSONB DEFAULT '{}',
    -- Exemplos:
    -- Video: { "resolutions": ["720p", "1080p"], "subtitles": ["en", "pt"] }
    -- SCORM: { "version": "2004", "manifest_url": "..." }
    -- PDF: { "pages": 50, "downloadable": true }

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Tags
CREATE TABLE courses.tags (
    course_id UUID REFERENCES courses.courses(id) ON DELETE CASCADE,
    tag VARCHAR(50) NOT NULL,
    PRIMARY KEY (course_id, tag)
);

-- Pré-requisitos
CREATE TABLE courses.prerequisites (
    course_id UUID REFERENCES courses.courses(id) ON DELETE CASCADE,
    prerequisite_course_id UUID REFERENCES courses.courses(id) ON DELETE CASCADE,
    is_required BOOLEAN DEFAULT TRUE,
    PRIMARY KEY (course_id, prerequisite_course_id),
    CHECK (course_id != prerequisite_course_id)
);

-- Reviews
CREATE TABLE courses.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID REFERENCES courses.courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL, -- FK lógica
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(course_id, user_id)
);

-- Índices
CREATE INDEX idx_courses_instructor ON courses.courses(instructor_id);
CREATE INDEX idx_courses_category ON courses.courses(category_id);
CREATE INDEX idx_courses_published ON courses.courses(is_published, published_at DESC);
CREATE INDEX idx_courses_search ON courses.courses USING GIN(search_vector);
CREATE INDEX idx_courses_slug ON courses.courses(slug);
CREATE INDEX idx_modules_course ON courses.modules(course_id, order_index);
CREATE INDEX idx_lessons_module ON courses.lessons(module_id, order_index);
CREATE INDEX idx_reviews_course ON courses.reviews(course_id);

-- Trigger para manter search_vector atualizado
CREATE OR REPLACE FUNCTION courses.update_search_vector() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('portuguese', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(NEW.short_description, '')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(NEW.description, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tsvector_update
BEFORE INSERT OR UPDATE ON courses.courses
FOR EACH ROW EXECUTE FUNCTION courses.update_search_vector();
```

**APIs REST:**

```
GET    /api/courses
GET    /api/courses/search
GET    /api/courses/:id
POST   /api/courses
PUT    /api/courses/:id
DELETE /api/courses/:id
POST   /api/courses/:id/publish
POST   /api/courses/:id/unpublish

GET    /api/courses/:id/modules
POST   /api/courses/:id/modules
PUT    /api/courses/:courseId/modules/:moduleId
DELETE /api/courses/:courseId/modules/:moduleId

GET    /api/courses/:courseId/modules/:moduleId/lessons
POST   /api/courses/:courseId/modules/:moduleId/lessons
PUT    /api/courses/:courseId/modules/:moduleId/lessons/:lessonId
DELETE /api/courses/:courseId/modules/:moduleId/lessons/:lessonId

GET    /api/courses/:id/reviews
POST   /api/courses/:id/reviews
GET    /api/courses/categories
```

**Busca Full-Text com PostgreSQL:**

```typescript
// src/modules/courses/application/queries/SearchCourses/SearchCoursesHandler.ts
export class SearchCoursesHandler {
  async handle(query: SearchCoursesQuery): Promise<Result<CourseDto[]>> {
    const {
      searchTerm,
      category,
      level,
      minRating,
      page = 1,
      limit = 20,
    } = query;

    let sql = `
      SELECT 
        c.*,
        ts_rank(c.search_vector, websearch_to_tsquery('portuguese', $1)) as relevance
      FROM courses.courses c
      WHERE c.is_published = true
    `;

    const params: any[] = [];
    let paramCount = 0;

    if (searchTerm) {
      params.push(searchTerm);
      paramCount++;
      sql += ` AND c.search_vector @@ websearch_to_tsquery('portuguese', $${paramCount})`;
    }

    if (category) {
      params.push(category);
      paramCount++;
      sql += ` AND c.category_id = $${paramCount}`;
    }

    if (level) {
      params.push(level);
      paramCount++;
      sql += ` AND c.level = $${paramCount}`;
    }

    if (minRating) {
      params.push(minRating);
      paramCount++;
      sql += ` AND c.rating >= $${paramCount}`;
    }

    sql += ` ORDER BY ${searchTerm ? "relevance DESC," : ""} c.rating DESC, c.created_at DESC`;

    const offset = (page - 1) * limit;
    params.push(limit, offset);
    sql += ` LIMIT $${++paramCount} OFFSET $${++paramCount}`;

    const result = await this.database.query(sql, params);

    return Result.ok(result.rows.map((row) => this.toDomain(row)));
  }
}
```

---

### 4.3 Módulo PROGRESS (Acompanhamento de Progresso)

**Responsabilidades:**

- Gestão de matrículas (enrollments)
- Tracking de progresso por lição
- Cálculo de conclusão de cursos
- Histórico de visualizações
- Certificados de conclusão

**Schema PostgreSQL:**

```sql
CREATE SCHEMA IF NOT EXISTS progress;

-- Matrículas (Enrollments)
CREATE TABLE progress.enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    course_id UUID NOT NULL,

    enrolled_at TIMESTAMP DEFAULT NOW(),
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    last_accessed_at TIMESTAMP,

    status VARCHAR(20) DEFAULT 'enrolled',
    -- enrolled, in_progress, completed, dropped, expired

    progress_percentage DECIMAL(5,2) DEFAULT 0,
    time_spent_seconds INTEGER DEFAULT 0,

    certificate_issued BOOLEAN DEFAULT FALSE,
    certificate_url VARCHAR(500),
    certificate_issued_at TIMESTAMP,

    -- Payment info (se aplicável)
    payment_status VARCHAR(20), -- pending, completed, refunded
    payment_id UUID,
    amount_paid DECIMAL(10,2),

    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(user_id, course_id)
);

-- Progresso por lição
CREATE TABLE progress.lesson_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enrollment_id UUID REFERENCES progress.enrollments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    lesson_id UUID NOT NULL,

    status VARCHAR(20) DEFAULT 'not_started',
    -- not_started, in_progress, completed

    progress_percentage DECIMAL(5,2) DEFAULT 0,

    -- Para vídeos
    last_position_seconds INTEGER DEFAULT 0,

    time_spent_seconds INTEGER DEFAULT 0,
    attempts INTEGER DEFAULT 0,

    started_at TIMESTAMP,
    completed_at TIMESTAMP,

    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    UNIQUE(user_id, lesson_id)
);

-- Eventos de progresso (para analytics)
CREATE TABLE progress.progress_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    lesson_id UUID NOT NULL,
    enrollment_id UUID REFERENCES progress.enrollments(id) ON DELETE CASCADE,

    event_type VARCHAR(50),
    -- started, heartbeat, paused, resumed, completed, bookmarked

    position_seconds INTEGER,
    session_id UUID,

    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT NOW()
);

-- Certificados
CREATE TABLE progress.certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enrollment_id UUID REFERENCES progress.enrollments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    course_id UUID NOT NULL,

    certificate_number VARCHAR(50) UNIQUE NOT NULL,
    issued_at TIMESTAMP DEFAULT NOW(),

    pdf_url VARCHAR(500),
    verification_code VARCHAR(100) UNIQUE,

    metadata JSONB DEFAULT '{}',

    UNIQUE(user_id, course_id)
);

-- Índices
CREATE INDEX idx_enrollments_user ON progress.enrollments(user_id);
CREATE INDEX idx_enrollments_course ON progress.enrollments(course_id);
CREATE INDEX idx_enrollments_status ON progress.enrollments(status);
CREATE INDEX idx_lesson_progress_user ON progress.lesson_progress(user_id);
CREATE INDEX idx_lesson_progress_enrollment ON progress.lesson_progress(enrollment_id);
CREATE INDEX idx_progress_events_user ON progress.progress_events(user_id, created_at DESC);
CREATE INDEX idx_progress_events_lesson ON progress.progress_events(lesson_id, created_at DESC);
CREATE INDEX idx_certificates_verification ON progress.certificates(verification_code);

-- View materializada para estatísticas
CREATE MATERIALIZED VIEW progress.course_statistics AS
SELECT
    course_id,
    COUNT(*) as total_enrollments,
    COUNT(*) FILTER (WHERE status = 'completed') as completed_count,
    AVG(progress_percentage) as avg_progress,
    AVG(EXTRACT(EPOCH FROM (completed_at - enrolled_at))/86400)
        FILTER (WHERE completed_at IS NOT NULL) as avg_completion_days
FROM progress.enrollments
GROUP BY course_id;

CREATE UNIQUE INDEX idx_course_stats ON progress.course_statistics(course_id);
```

**APIs REST:**

```
POST   /api/enrollments
GET    /api/enrollments/my-courses
GET    /api/enrollments/:id
DELETE /api/enrollments/:id

POST   /api/progress/lessons/:lessonId/start
POST   /api/progress/lessons/:lessonId/complete
PUT    /api/progress/lessons/:lessonId/position
POST   /api/progress/lessons/:lessonId/heartbeat

GET    /api/progress/courses/:courseId
GET    /api/progress/courses/:courseId/detailed

GET    /api/certificates/:certificateId
GET    /api/certificates/verify/:verificationCode
```

---

### 4.4 Módulo ASSESSMENT (Avaliações e Quizzes)

**Responsabilidades:**

- Criação de quizzes e provas
- Banco de questões
- Múltiplos tipos de questões
- Correção automática e manual
- Controle de tentativas
- Anti-fraude básico

**Schema PostgreSQL:**

```sql
CREATE SCHEMA IF NOT EXISTS assessment;

-- Avaliações
CREATE TABLE assessment.assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id UUID, -- FK lógica para courses.lessons
    created_by UUID NOT NULL,

    title VARCHAR(255) NOT NULL,
    description TEXT,
    instructions TEXT,

    assessment_type VARCHAR(20) CHECK (assessment_type IN ('quiz', 'exam', 'assignment')),

    -- Configurações
    duration_minutes INTEGER,
    passing_score DECIMAL(5,2) DEFAULT 70.0,
    max_attempts INTEGER,

    -- Comportamento
    randomize_questions BOOLEAN DEFAULT FALSE,
    randomize_options BOOLEAN DEFAULT FALSE,
    show_correct_answers BOOLEAN DEFAULT TRUE,
    show_correct_answers_after VARCHAR(20) DEFAULT 'submission',
    -- submission, grading, never
    show_score_immediately BOOLEAN DEFAULT TRUE,

    -- Proctoring
    require_webcam BOOLEAN DEFAULT FALSE,
    prevent_copy_paste BOOLEAN DEFAULT TRUE,

    -- Disponibilidade
    available_from TIMESTAMP,
    available_until TIMESTAMP,

    is_active BOOLEAN DEFAULT TRUE,

    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Questões
CREATE TABLE assessment.questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID REFERENCES assessment.assessments(id) ON DELETE CASCADE,

    question_type VARCHAR(20) CHECK (question_type IN
        ('multiple_choice', 'true_false', 'essay', 'fill_blank', 'matching')
    ),

    question_text TEXT NOT NULL,
    explanation TEXT, -- Explicação da resposta correta

    points DECIMAL(5,2) DEFAULT 1.0,
    order_index INTEGER,

    -- JSONB para configurações específicas
    metadata JSONB DEFAULT '{}',
    -- Exemplo para fill_blank: { "blanks": ["word1", "word2"] }
    -- Exemplo para matching: { "pairs": [["A", "1"], ["B", "2"]] }

    created_at TIMESTAMP DEFAULT NOW()
);

-- Opções de questões (para multiple choice, true/false)
CREATE TABLE assessment.question_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID REFERENCES assessment.questions(id) ON DELETE CASCADE,

    option_text TEXT NOT NULL,
    is_correct BOOLEAN DEFAULT FALSE,
    order_index INTEGER,

    feedback TEXT, -- Feedback específico para esta opção

    created_at TIMESTAMP DEFAULT NOW()
);

-- Tentativas de avaliação
CREATE TABLE assessment.attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID REFERENCES assessment.assessments(id),
    user_id UUID NOT NULL,

    started_at TIMESTAMP NOT NULL,
    submitted_at TIMESTAMP,

    score DECIMAL(5,2),
    max_score DECIMAL(5,2),
    passed BOOLEAN,

    time_spent_seconds INTEGER,

    -- Security
    ip_address INET,
    user_agent TEXT,

    -- Status
    status VARCHAR(20) DEFAULT 'in_progress',
    -- in_progress, submitted, graded, abandoned

    -- Auto-grading vs manual
    requires_grading BOOLEAN DEFAULT FALSE,
    graded_by UUID,
    graded_at TIMESTAMP,

    feedback TEXT, -- Feedback geral do instrutor

    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Respostas
CREATE TABLE assessment.answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id UUID REFERENCES assessment.attempts(id) ON DELETE CASCADE,
    question_id UUID REFERENCES assessment.questions(id),

    -- Para múltipla escolha
    selected_option_ids UUID[],

    -- Para dissertativas
    text_answer TEXT,

    -- Correção
    is_correct BOOLEAN,
    points_earned DECIMAL(5,2),

    -- Feedback específico
    feedback TEXT,

    graded_at TIMESTAMP,
    graded_by UUID,

    created_at TIMESTAMP DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_assessments_lesson ON assessment.assessments(lesson_id);
CREATE INDEX idx_assessments_active ON assessment.assessments(is_active);
CREATE INDEX idx_questions_assessment ON assessment.questions(assessment_id, order_index);
CREATE INDEX idx_options_question ON assessment.question_options(question_id, order_index);
CREATE INDEX idx_attempts_user ON assessment.attempts(user_id);
CREATE INDEX idx_attempts_assessment ON assessment.attempts(assessment_id);
CREATE INDEX idx_attempts_status ON assessment.attempts(status);
CREATE INDEX idx_answers_attempt ON assessment.answers(attempt_id);
```

**APIs REST:**

```
GET    /api/assessments/:id
POST   /api/assessments
PUT    /api/assessments/:id
DELETE /api/assessments/:id

POST   /api/assessments/:id/questions
PUT    /api/assessments/:assessmentId/questions/:questionId
DELETE /api/assessments/:assessmentId/questions/:questionId

POST   /api/assessments/:id/start
POST   /api/assessments/:id/submit
GET    /api/assessments/:id/attempts
GET    /api/assessments/:assessmentId/attempts/:attemptId

POST   /api/assessments/:assessmentId/attempts/:attemptId/grade
```

---

### 4.5 Módulo NOTIFICATIONS (Notificações)

**Responsabilidades:**

- Envio de emails
- Push notifications
- Notificações in-app
- Templates de mensagens
- Preferências de notificação
- Agendamento e throttling

**Schema PostgreSQL:**

```sql
CREATE SCHEMA IF NOT EXISTS notifications;

-- Notificações
CREATE TABLE notifications.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,

    type VARCHAR(50) NOT NULL,
    -- course_published, enrollment_confirmation, lesson_completed,
    -- certificate_issued, assignment_graded, new_message, etc.

    channel VARCHAR(20) CHECK (channel IN ('email', 'push', 'in_app', 'sms')),

    title VARCHAR(255),
    message TEXT,

    -- Dados adicionais
    data JSONB DEFAULT '{}',

    -- Status
    status VARCHAR(20) DEFAULT 'pending',
    -- pending, sent, failed, read

    sent_at TIMESTAMP,
    read_at TIMESTAMP,
    clicked_at TIMESTAMP,

    -- Retry
    attempts INTEGER DEFAULT 0,
    last_error TEXT,

    created_at TIMESTAMP DEFAULT NOW()
);

-- Templates de notificação
CREATE TABLE notifications.templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,

    channel VARCHAR(20),

    -- Email específico
    subject VARCHAR(255),
    body_html TEXT,
    body_text TEXT,

    -- Push específico
    push_title VARCHAR(100),
    push_body VARCHAR(255),

    -- Variáveis disponíveis
    variables JSONB DEFAULT '[]',
    -- Exemplo: ["user_name", "course_title", "certificate_url"]

    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Preferências de notificação
CREATE TABLE notifications.preferences (
    user_id UUID PRIMARY KEY,

    email_enabled BOOLEAN DEFAULT TRUE,
    push_enabled BOOLEAN DEFAULT TRUE,
    sms_enabled BOOLEAN DEFAULT FALSE,

    -- Preferências por tipo
    preferences JSONB DEFAULT '{}',
    -- Exemplo:
    -- {
    --   "course_updates": { "email": true, "push": false },
    --   "new_assignments": { "email": true, "push": true }
    -- }

    updated_at TIMESTAMP DEFAULT NOW()
);

-- Scheduled notifications (para futuro)
CREATE TABLE notifications.scheduled (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,

    notification_type VARCHAR(50),
    scheduled_for TIMESTAMP NOT NULL,

    template_id UUID REFERENCES notifications.templates(id),
    data JSONB DEFAULT '{}',

    status VARCHAR(20) DEFAULT 'pending',
    -- pending, sent, cancelled

    created_at TIMESTAMP DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_notifications_user ON notifications.notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_status ON notifications.notifications(status);
CREATE INDEX idx_notifications_type ON notifications.notifications(type);
CREATE INDEX idx_scheduled_time ON notifications.scheduled(scheduled_for)
    WHERE status = 'pending';
```

**APIs REST:**

```
GET    /api/notifications
GET    /api/notifications/:id
PUT    /api/notifications/:id/read
PUT    /api/notifications/mark-all-read
DELETE /api/notifications/:id

GET    /api/notifications/preferences
PUT    /api/notifications/preferences
```

---

### 4.6 Módulo CONTENT (Gestão de Conteúdo)

**Responsabilidades:**

- Upload de arquivos e vídeos
- Armazenamento em S3/MinIO
- Geração de thumbnails
- Streaming de vídeo
- Controle de acesso

**Schema PostgreSQL:**

```sql
CREATE SCHEMA IF NOT EXISTS content;

-- Arquivos de conteúdo
CREATE TABLE content.files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uploaded_by UUID NOT NULL,

    -- Relacionamento (pode ser de vários tipos)
    entity_type VARCHAR(50), -- lesson, course, user_avatar, etc
    entity_id UUID,

    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100),
    file_size BIGINT, -- em bytes

    -- Storage
    storage_provider VARCHAR(20) DEFAULT 's3', -- s3, local, etc
    storage_path VARCHAR(500) NOT NULL,
    storage_bucket VARCHAR(100),

    -- URLs
    public_url VARCHAR(1000),
    cdn_url VARCHAR(1000),

    -- Vídeo específico
    is_video BOOLEAN DEFAULT FALSE,
    duration_seconds INTEGER,

    -- Status de processamento
    processing_status VARCHAR(20) DEFAULT 'uploaded',
    -- uploaded, processing, completed, failed
    processing_progress INTEGER DEFAULT 0,

    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Versões de vídeo (para adaptive bitrate)
CREATE TABLE content.video_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES content.files(id) ON DELETE CASCADE,

    resolution VARCHAR(20), -- 360p, 480p, 720p, 1080p, 4k
    bitrate INTEGER,
    codec VARCHAR(20),

    file_size BIGINT,
    storage_path VARCHAR(500),
    cdn_url VARCHAR(1000),

    created_at TIMESTAMP DEFAULT NOW()
);

-- Legendas
CREATE TABLE content.subtitles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES content.files(id) ON DELETE CASCADE,

    language VARCHAR(10) NOT NULL, -- pt-BR, en, es, etc
    format VARCHAR(20) DEFAULT 'vtt', -- vtt, srt, ass

    storage_path VARCHAR(500),
    cdn_url VARCHAR(1000),

    is_auto_generated BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT NOW()
);

-- Thumbnails
CREATE TABLE content.thumbnails (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID REFERENCES content.files(id) ON DELETE CASCADE,

    size VARCHAR(20), -- small, medium, large
    width INTEGER,
    height INTEGER,

    storage_path VARCHAR(500),
    cdn_url VARCHAR(1000),

    created_at TIMESTAMP DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_files_entity ON content.files(entity_type, entity_id);
CREATE INDEX idx_files_uploaded_by ON content.files(uploaded_by);
CREATE INDEX idx_video_versions_file ON content.video_versions(file_id);
CREATE INDEX idx_subtitles_file ON content.subtitles(file_id);
```

---

## 5. COMUNICAÇÃO ENTRE MÓDULOS

### 5.1 Padrões de Comunicação

#### 1. Chamada Direta via Contrato (Síncrono)

```typescript
// src/modules/progress/application/commands/EnrollInCourse/EnrollInCourseHandler.ts
import { IAuthModule } from "@modules/auth";
import { ICoursesModule } from "@modules/courses";
import { Result } from "@shared/application/Result";

export class EnrollInCourseHandler {
  constructor(
    private authModule: IAuthModule,
    private coursesModule: ICoursesModule,
    private enrollmentRepository: IEnrollmentRepository,
    private unitOfWork: UnitOfWork,
  ) {}

  async handle(command: EnrollInCourseCommand): Promise<Result<string>> {
    try {
      await this.unitOfWork.begin();

      // 1. Verificar se usuário existe
      const userExists = await this.authModule.userExists(command.userId);
      if (!userExists) {
        return Result.fail("User not found");
      }

      // 2. Verificar se curso existe e está publicado
      const courseResult = await this.coursesModule.getCourseById(
        command.courseId,
      );
      if (courseResult.isFailure) {
        return Result.fail("Course not found");
      }

      const course = courseResult.value;
      if (!course.isPublished) {
        return Result.fail("Course is not published");
      }

      // 3. Verificar pré-requisitos
      const hasPrerequisites = await this.coursesModule.checkPrerequisites(
        command.userId,
        command.courseId,
      );

      if (!hasPrerequisites) {
        return Result.fail("Prerequisites not met");
      }

      // 4. Verificar vagas disponíveis
      if (course.maxStudents && course.totalEnrollments >= course.maxStudents) {
        return Result.fail("Course is full");
      }

      // 5. Criar enrollment
      const enrollment = Enrollment.create(
        command.userId,
        command.courseId,
        course.price,
      );

      await this.enrollmentRepository.save(enrollment);

      // 6. Incrementar contador de enrollments
      await this.coursesModule.incrementEnrollmentCount(command.courseId);

      await this.unitOfWork.commit();

      return Result.ok(enrollment.id);
    } catch (error) {
      await this.unitOfWork.rollback();
      return Result.fail(`Enrollment failed: ${error.message}`);
    }
  }
}
```

#### 2. Domain Events (Assíncrono)

```typescript
// src/shared/infrastructure/event-bus/InMemoryEventBus.ts
import { DomainEvent } from "@shared/domain/DomainEvent";

type EventHandler<T extends DomainEvent> = (event: T) => Promise<void>;

export class InMemoryEventBus implements IEventBus {
  private handlers: Map<string, EventHandler<any>[]> = new Map();

  subscribe<T extends DomainEvent>(
    eventName: string,
    handler: EventHandler<T>,
  ): void {
    if (!this.handlers.has(eventName)) {
      this.handlers.set(eventName, []);
    }
    this.handlers.get(eventName)!.push(handler);
  }

  async publish<T extends DomainEvent>(event: T): Promise<void> {
    const handlers = this.handlers.get(event.eventName) || [];

    // Executar handlers em paralelo (fire-and-forget)
    const promises = handlers.map((handler) =>
      handler(event).catch((error) => {
        console.error(`Error handling event ${event.eventName}:`, error);
        // Pode enviar para dead letter queue aqui
      }),
    );

    await Promise.allSettled(promises);
  }
}
```

```typescript
// src/bootstrap.ts - Registro de event handlers
export function setupEventHandlers(container: DIContainer) {
  const eventBus = container.resolve<IEventBus>("EventBus");
  const notificationsModule = container.resolve<INotificationsModule>(
    "NotificationsModule",
  );
  const progressModule = container.resolve<IProgressModule>("ProgressModule");

  // Quando usuário se registra
  eventBus.subscribe("user.registered", async (event: UserRegistered) => {
    await notificationsModule.sendWelcomeEmail(event.userId, event.email);
  });

  // Quando curso é publicado
  eventBus.subscribe("course.published", async (event: CoursePublished) => {
    await notificationsModule.notifySubscribers(event.courseId);
  });

  // Quando usuário completa lição
  eventBus.subscribe("lesson.completed", async (event: LessonCompleted) => {
    await progressModule.updateCourseProgress(event.userId, event.courseId);
  });

  // Quando curso é completado
  eventBus.subscribe("course.completed", async (event: CourseCompleted) => {
    await progressModule.issueCertificate(event.userId, event.courseId);
  });
}
```

### 5.2 Dependency Injection

```typescript
// src/config/container.ts
import { Container } from "inversify";

export function setupContainer(): Container {
  const container = new Container();

  // Shared Infrastructure
  container.bind<Database>("Database").to(PostgresDatabase).inSingletonScope();
  container.bind<IEventBus>("EventBus").to(InMemoryEventBus).inSingletonScope();
  container.bind<ICache>("Cache").to(RedisCache).inSingletonScope();

  // Auth Module
  container.bind<IUserRepository>("UserRepository").to(PostgresUserRepository);
  container.bind<IAuthModule>("AuthModule").to(AuthModule).inSingletonScope();

  // Courses Module
  container
    .bind<ICourseRepository>("CourseRepository")
    .to(PostgresCourseRepository);
  container
    .bind<ICoursesModule>("CoursesModule")
    .to(CoursesModule)
    .inSingletonScope();

  // Progress Module
  container
    .bind<IEnrollmentRepository>("EnrollmentRepository")
    .to(PostgresEnrollmentRepository);
  container
    .bind<IProgressModule>("ProgressModule")
    .to(ProgressModule)
    .inSingletonScope();

  // ... outros módulos

  return container;
}
```

---

## 6. INFRAESTRUTURA E DEVOPS

### 6.1 Docker Compose (Desenvolvimento Local)

```yaml
# docker-compose.yml
version: "3.8"

services:
  # Aplicação
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: development
      DATABASE_URL: postgresql://postgres:postgres@postgres:5432/lms
      REDIS_URL: redis://redis:6379
      RABBITMQ_URL: amqp://rabbitmq:5672
      AWS_S3_BUCKET: lms-dev
    volumes:
      - ./src:/app/src
      - ./package.json:/app/package.json
    depends_on:
      - postgres
      - redis
      - rabbitmq
    command: npm run dev

  # PostgreSQL
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: lms
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./migrations:/docker-entrypoint-initdb.d

  # Redis
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  # RabbitMQ
  rabbitmq:
    image: rabbitmq:3-management-alpine
    ports:
      - "5672:5672"
      - "15672:15672" # Management UI
    environment:
      RABBITMQ_DEFAULT_USER: admin
      RABBITMQ_DEFAULT_PASS: admin
    volumes:
      - rabbitmq_data:/var/lib/rabbitmq

  # MinIO (S3 local)
  minio:
    image: minio/minio
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    command: server /data --console-address ":9001"
    volumes:
      - minio_data:/data

volumes:
  postgres_data:
  redis_data:
  rabbitmq_data:
  minio_data:
```

### 6.2 Dockerfile (Produção)

```dockerfile
# Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

# Copiar arquivos de dependências
COPY package*.json ./
COPY tsconfig.json ./

# Instalar dependências
RUN npm ci --only=production

# Copiar código fonte
COPY src ./src

# Build TypeScript
RUN npm run build

# Stage final
FROM node:20-alpine

WORKDIR /app

# Copiar apenas o necessário
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./

# Usuário não-root
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001
USER nodejs

EXPOSE 3000

CMD ["node", "dist/server.js"]
```

### 6.3 CI/CD Pipeline

```yaml
# .github/workflows/ci-cd.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: lms_test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432

      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: "20"
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Run linter
        run: npm run lint

      - name: Run type check
        run: npm run type-check

      - name: Run unit tests
        run: npm run test:unit

      - name: Run integration tests
        run: npm run test:integration
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/lms_test
          REDIS_URL: redis://localhost:6379

      - name: Run architecture tests
        run: npm run test:architecture

      - name: Upload coverage
        uses: codecov/codecov-action@v3

  build:
    needs: test
    runs-on: ubuntu-latest
    if: github.event_name == 'push'

    steps:
      - uses: actions/checkout@v3

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v2

      - name: Login to Container Registry
        uses: docker/login-action@v2
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Build and push
        uses: docker/build-push-action@v4
        with:
          context: .
          push: true
          tags: |
            ghcr.io/${{ github.repository }}:latest
            ghcr.io/${{ github.repository }}:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  deploy:
    needs: build
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'

    steps:
      - name: Deploy to production
        # Adicionar steps de deploy aqui
        run: echo "Deploy to production"
```

### 6.4 Kubernetes (Para Escala)

```yaml
# k8s/deployment.yml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: lms-app
  namespace: lms
spec:
  replicas: 3
  selector:
    matchLabels:
      app: lms-app
  template:
    metadata:
      labels:
        app: lms-app
    spec:
      containers:
        - name: app
          image: ghcr.io/org/lms:latest
          ports:
            - containerPort: 3000
          env:
            - name: NODE_ENV
              value: "production"
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: lms-secrets
                  key: database-url
            - name: REDIS_URL
              valueFrom:
                secretKeyRef:
                  name: lms-secrets
                  key: redis-url
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 30
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /ready
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: lms-app
  namespace: lms
spec:
  selector:
    app: lms-app
  ports:
    - port: 80
      targetPort: 3000
  type: LoadBalancer
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: lms-app-hpa
  namespace: lms
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: lms-app
  minReplicas: 3
  maxReplicas: 20
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80
```

---

## 7. SEGURANÇA

### 7.1 Camadas de Segurança

**1. Application Security:**

- HTTPS obrigatório (TLS 1.3)
- CORS configurado adequadamente
- CSRF tokens
- Input validation (Zod/Joi)
- SQL injection prevention (prepared statements)
- XSS protection (Content Security Policy)
- Rate limiting (Redis)

**2. Authentication & Authorization:**

- JWT com expiração curta (15 min) + refresh token (7 dias)
- Password hashing (bcrypt, rounds=12)
- MFA opcional para usuários
- MFA obrigatório para administradores
- Session management

**3. Data Security:**

- Encryption at rest (PostgreSQL encryption)
- Encryption in transit (TLS)
- Sensitive data masking em logs
- PII data encryption (field-level)
- Secrets management (environment variables)

**4. Audit & Compliance:**

- Audit logs de todas as ações sensíveis
- GDPR/LGPD compliance
- Right to access (export de dados)
- Right to deletion (anonimização)
- Data retention policies

### 7.2 Implementação de Segurança

```typescript
// src/api/middleware/authentication.ts
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ error: "No token provided" });
    }

    const authModule = container.resolve<IAuthModule>("AuthModule");
    const result = await authModule.validateToken(token);

    if (result.isFailure) {
      return res.status(401).json({ error: "Invalid token" });
    }

    req.user = result.value;
    next();
  } catch (error) {
    return res.status(401).json({ error: "Authentication failed" });
  }
};
```

```typescript
// src/api/middleware/authorization.ts
export const authorize = (...requiredPermissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const authModule = container.resolve<IAuthModule>("AuthModule");

    for (const permission of requiredPermissions) {
      const hasPermission = await authModule.hasPermission(
        req.user.userId,
        permission,
      );

      if (!hasPermission) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }
    }

    next();
  };
};

// Uso:
router.post(
  "/courses",
  authenticate,
  authorize("courses:create"),
  courseController.create,
);
```

---

## 8. PERFORMANCE E ESCALABILIDADE

### 8.1 Estratégias de Cache

```typescript
// src/shared/infrastructure/cache/CacheDecorator.ts
export function Cacheable(options: CacheOptions) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const cache = container.resolve<ICache>("Cache");
      const cacheKey = options.keyGenerator(...args);

      // Tentar buscar do cache
      const cached = await cache.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Executar método original
      const result = await originalMethod.apply(this, args);

      // Salvar no cache
      await cache.set(cacheKey, JSON.stringify(result), options.ttl);

      return result;
    };

    return descriptor;
  };
}

// Uso:
class CourseService {
  @Cacheable({
    keyGenerator: (courseId: string) => `course:${courseId}`,
    ttl: 300, // 5 minutos
  })
  async getCourseById(courseId: string): Promise<CourseDto> {
    // ...
  }
}
```

### 8.2 Database Optimization

```sql
-- Índices compostos para queries comuns
CREATE INDEX idx_enrollments_user_status
  ON progress.enrollments(user_id, status)
  WHERE status IN ('enrolled', 'in_progress');

-- Índices parciais
CREATE INDEX idx_active_courses
  ON courses.courses(id, updated_at)
  WHERE is_published = TRUE;

-- Views materializadas para analytics
CREATE MATERIALIZED VIEW analytics.daily_stats AS
SELECT
  DATE(created_at) as date,
  COUNT(*) FILTER (WHERE status = 'completed') as completed_courses,
  COUNT(*) FILTER (WHERE status = 'enrolled') as new_enrollments,
  AVG(progress_percentage) as avg_progress
FROM progress.enrollments
GROUP BY DATE(created_at);

-- Refresh automático (via cron job)
REFRESH MATERIALIZED VIEW CONCURRENTLY analytics.daily_stats;
```

### 8.3 Connection Pooling

```typescript
// src/config/database.ts
import { Pool } from "pg";

export const createDatabasePool = () => {
  return new Pool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || "5432"),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    // Pool configuration
    max: 20, // máximo de conexões
    min: 5, // mínimo de conexões
    idleTimeoutMillis: 30000, // timeout de conexão idle
    connectionTimeoutMillis: 2000,

    // Statement timeout
    statement_timeout: 30000, // 30s
    query_timeout: 30000,
  });
};
```

---

## 9. MONITORAMENTO E OBSERVABILIDADE

### 9.1 Health Checks

```typescript
// src/api/routes/health.ts
export const healthRouter = Router();

healthRouter.get("/health", async (req, res) => {
  const db = container.resolve<Database>("Database");
  const cache = container.resolve<ICache>("Cache");

  const checks = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    checks: {
      database: "unknown",
      cache: "unknown",
      memory: "unknown",
    },
  };

  // Check database
  try {
    await db.query("SELECT 1");
    checks.checks.database = "healthy";
  } catch {
    checks.checks.database = "unhealthy";
    checks.status = "degraded";
  }

  // Check cache
  try {
    await cache.ping();
    checks.checks.cache = "healthy";
  } catch {
    checks.checks.cache = "unhealthy";
    checks.status = "degraded";
  }

  // Check memory
  const usage = process.memoryUsage();
  const maxMemory = 512 * 1024 * 1024; // 512MB
  if (usage.heapUsed > maxMemory * 0.9) {
    checks.checks.memory = "warning";
  } else {
    checks.checks.memory = "healthy";
  }

  const statusCode = checks.status === "ok" ? 200 : 503;
  res.status(statusCode).json(checks);
});
```

### 9.2 Logging

```typescript
// src/shared/infrastructure/logger/Logger.ts
import winston from "winston";

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json(),
  ),
  defaultMeta: {
    service: "lms-api",
    environment: process.env.NODE_ENV,
  },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
      ),
    }),
    new winston.transports.File({
      filename: "logs/error.log",
      level: "error",
    }),
    new winston.transports.File({
      filename: "logs/combined.log",
    }),
  ],
});
```

### 9.3 Métricas (Prometheus)

```typescript
// src/shared/infrastructure/metrics/Metrics.ts
import prometheus from "prom-client";

export class Metrics {
  private static register = new prometheus.Registry();

  static httpRequestDuration = new prometheus.Histogram({
    name: "http_request_duration_seconds",
    help: "Duration of HTTP requests in seconds",
    labelNames: ["method", "route", "status_code"],
    buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
  });

  static httpRequestTotal = new prometheus.Counter({
    name: "http_requests_total",
    help: "Total number of HTTP requests",
    labelNames: ["method", "route", "status_code"],
  });

  static databaseQueryDuration = new prometheus.Histogram({
    name: "database_query_duration_seconds",
    help: "Duration of database queries in seconds",
    labelNames: ["query_type"],
    buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
  });

  static async getMetrics(): Promise<string> {
    return this.register.metrics();
  }
}

// Middleware para tracking
export const metricsMiddleware = (req, res, next) => {
  const start = Date.now();

  res.on("finish", () => {
    const duration = (Date.now() - start) / 1000;

    Metrics.httpRequestDuration
      .labels(
        req.method,
        req.route?.path || "unknown",
        res.statusCode.toString(),
      )
      .observe(duration);

    Metrics.httpRequestTotal
      .labels(
        req.method,
        req.route?.path || "unknown",
        res.statusCode.toString(),
      )
      .inc();
  });

  next();
};
```

---

## 10. ROADMAP DE IMPLEMENTAÇÃO

### Fase 1: MVP (8-10 semanas)

**Semana 1-2: Setup & Fundação**

- ✅ Setup do projeto (TypeScript, ESLint, Prettier)
- ✅ Docker Compose para desenvolvimento
- ✅ PostgreSQL com schemas
- ✅ Shared Kernel (Entity, AggregateRoot, DomainEvent, Result)
- ✅ Event Bus (InMemoryEventBus)
- ✅ CI/CD básico

**Semana 3-4: Módulo Auth**

- ✅ Domain: User entity
- ✅ Application: RegisterUser, LoginUser commands
- ✅ Infrastructure: PostgresUserRepository
- ✅ Presentation: REST controllers
- ✅ JWT authentication
- ✅ Tests (unit + integration)

**Semana 5-6: Módulo Courses**

- ✅ Domain: Course, Module, Lesson entities
- ✅ Application: CreateCourse, PublishCourse, SearchCourses
- ✅ Infrastructure: PostgreSQL repositories
- ✅ Full-text search implementation
- ✅ Presentation: REST controllers
- ✅ Tests

**Semana 7-8: Módulo Progress**

- ✅ Domain: Enrollment, LessonProgress
- ✅ Application: EnrollInCourse, UpdateProgress
- ✅ Infrastructure: Repositories
- ✅ Progress calculation logic
- ✅ Tests

**Semana 9-10: Integrações & Polish**

- ✅ Módulo Content (básico - upload para S3)
- ✅ Módulo Notifications (básico - email)
- ✅ Event handlers entre módulos
- ✅ Frontend básico (React)
- ✅ Video player
- ✅ Testes E2E

### Fase 2: Crescimento (8-10 semanas)

**Semana 11-12: Assessment**

- ✅ Módulo Assessment completo
- ✅ Quiz builder
- ✅ Auto-grading
- ✅ Manual grading para essays

**Semana 13-14: Gamificação**

- ✅ Sistema de pontos
- ✅ Badges
- ✅ Leaderboards
- ✅ Achievements

**Semana 15-16: Social Features**

- ✅ Fórum de discussões
- ✅ Comentários em lições
- ✅ Reviews de cursos
- ✅ Perfis públicos

**Semana 17-18: Mobile**

- ✅ React Native app
- ✅ Offline mode básico
- ✅ Push notifications

**Semana 19-20: Advanced Content**

- ✅ SCORM support
- ✅ Live classes (básico)
- ✅ Assignment submissions
- ✅ Video transcoding (múltiplas resoluções)

### Fase 3: Escala (6-8 semanas)

**Semana 21-22: Performance**

- ✅ Read replicas
- ✅ Redis caching strategy
- ✅ CDN optimization
- ✅ Load testing

**Semana 23-24: Analytics**

- ✅ Analytics dashboard
- ✅ Reporting system
- ✅ Data export
- ✅ BI integration

**Semana 25-26: Multi-tenancy**

- ✅ Tenant isolation
- ✅ White-label support
- ✅ Custom domains
- ✅ Tenant-specific configs

### Fase 4: Inovação (Ongoing)

- AI-powered recommendations
- Automated content generation
- Advanced proctoring
- VR/AR experiences
- Blockchain certificates

---

## 11. ESTIMATIVAS E CUSTOS

### 11.1 Time Necessário

**MVP (Fase 1):**

- 1 Tech Lead
- 2 Full-stack Developers
- 1 Frontend Developer
- 1 QA Engineer
- 1 Product Manager
  **Total: 6 pessoas**

**Crescimento (Fases 2-3):**

- 1 Tech Lead
- 3 Backend Developers
- 2 Frontend Developers
- 1 Mobile Developer
- 2 QA Engineers
- 1 DevOps Engineer
- 1 Product Manager
- 1 Designer
  **Total: 12 pessoas**

### 11.2 Custos Estimados (Mensais)

**Infraestrutura AWS (MVP):**

- EC2/ECS: $300
- RDS PostgreSQL: $200
- ElastiCache Redis: $100
- S3: $100
- CloudFront: $150
- Outros: $150
  **Total: ~$1,000/mês**

**Infraestrutura (Escala - 100k usuários):**

- Compute: $2,000
- Database: $1,500
- Cache: $500
- Storage: $500
- CDN: $1,000
- Outros: $500
  **Total: ~$6,000/mês**

**SaaS e Ferramentas:**

- Monitoring: $200
- CI/CD: $100
- Email: $100
- Other tools: $200
  **Total: ~$600/mês**

### 11.3 KPIs de Sucesso

**Produto:**

- MAU > 10k (MVP), > 100k (Scale)
- Course completion rate > 60%
- NPS > 50
- Churn rate < 5%

**Técnicos:**

- Uptime > 99.9%
- API p95 < 200ms
- Error rate < 0.1%
- Deploy frequency: diário

**Negócio:**

- MRR growth > 20% MoM
- LTV/CAC > 3
- Payback period < 6 meses

---

## 12. MIGRAÇÃO PARA MICROSERVIÇOS (FUTURO)

### 12.1 Quando Migrar?

**Indicadores:**

- Time > 30 desenvolvedores
- Módulos precisam escalar independentemente
- Deploy frequency limitado pelo monolito
- Tecnologias diferentes necessárias

### 12.2 Estratégia de Extração

**Passo 1: Extrair módulo Auth**

```
Monolito                    Auth Service (novo)
├── modules/
│   ├── auth/       ──────>  Extraído para serviço
│   ├── courses/
│   └── ...

Comunicação via HTTP:
CoursesModule → AuthServiceClient (implementa IAuthModule)
```

**Passo 2: Migrar Event Bus**

```
InMemoryEventBus → RabbitMQEventBus
(Sem mudança de código nos módulos!)
```

**Passo 3: Extração gradual**

```
Ano 1: Monolito completo
Ano 2: Auth separado
Ano 3: Notifications separado
Ano 4: 3-4 microserviços principais
```

---

## 13. CONCLUSÃO

### 13.1 Principais Decisões

**Arquitetura:**
✅ Monolito Modular (não microserviços)
✅ PostgreSQL único (não MongoDB/Elasticsearch)
✅ Event-Driven dentro do monolito
✅ Preparado para extração futura

**Por quê?**

- 10x mais rápido para desenvolver
- 10x mais simples de operar
- Debugging trivial
- Refactoring seguro
- Pode virar microserviços depois

### 13.2 Próximos Passos

1. **Setup inicial** (Semana 1)
   - Criar repositório
   - Setup Docker Compose
   - Criar estrutura de pastas

2. **Primeiro módulo** (Semana 2-3)
   - Implementar módulo Auth
   - Testes de exemplo
   - CI/CD básico

3. **Iteração** (Semana 4+)
   - Adicionar módulos gradualmente
   - Validar com usuários cedo
   - Ajustar baseado em feedback

### 13.3 Princípios de Sucesso

✅ Start simple, measure everything, scale when needed
✅ Monolith first, microservices later (if needed)
✅ One database to rule them all (PostgreSQL)
✅ Events for async, contracts for sync
✅ Test architecture boundaries
✅ Document decisions (ADRs)

---

**Versão:** 2.0  
**Data:** Fevereiro 2026  
**Mudanças principais:**

- Arquitetura migrada de microserviços para monolito modular
- MongoDB removido (PostgreSQL com JSONB)
- Elasticsearch removido (PostgreSQL full-text search)
- Stack tecnológico simplificado
- Código de exemplo atualizado
- Roadmap ajustado para nova arquitetura
