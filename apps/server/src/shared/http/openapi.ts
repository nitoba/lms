import { INestApplication } from '@nestjs/common'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { apiReference } from '@scalar/nestjs-api-reference'
import { AuthService } from '@thallesp/nestjs-better-auth'
import { merge } from 'es-toolkit/compat'
import { Auth } from '@/modules/auth/infra/auth/better-auth.config'
import { EnvService } from '../env/env.service'

export class OpenAPIService {
  constructor(private readonly app: INestApplication) {}

  async addDocumentation() {
    const authService = this.app.get(AuthService<Auth>)
    const envService = this.app.get(EnvService)

    const config = new DocumentBuilder()
      .setTitle('LMS API')
      .setDescription('The LMS API description')
      .setVersion('1.0')
      .build()

    const authOpenApiSchema = await authService.api.generateOpenAPISchema()

    const apiOpenApiSchema = SwaggerModule.createDocument(this.app, config)

    authOpenApiSchema.servers = authOpenApiSchema.servers.map((server) => ({
      url: server.url.replaceAll('api/auth', ''),
    }))

    // Remover endpoints /api/auth do apiOpenApiSchema
    apiOpenApiSchema.paths = Object.fromEntries(
      Object.entries(apiOpenApiSchema.paths).filter(
        ([path]) => !path.startsWith('/api/auth'),
      ),
    )

    if (authOpenApiSchema.paths) {
      // Modificar endpoints de authOpenApiSchema para começar com /api/auth, evitando repetição
      const newPaths = {}
      Object.entries(authOpenApiSchema.paths).forEach(([path, methods]) => {
        for (const method in methods) {
          if (methods[method].tags?.includes('Default')) {
            methods[method].tags = ['Auth']
          }
        }
        const normalizedPath = path.startsWith('/api/auth')
          ? path
          : `/api/auth${path}`
        newPaths[normalizedPath] = methods
      })
      authOpenApiSchema.paths = newPaths
    }

    const openAPISchema = merge(authOpenApiSchema, apiOpenApiSchema)

    this.app.use(
      '/docs',
      apiReference({
        content: openAPISchema,
      }),
    )
  }
}
