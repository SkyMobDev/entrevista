# Problema de Empacotamento de Retângulos - Entrevista

## Visão Geral do Problema

Construa uma interface que permite arrastar retângulos para um painel com as seguintes funcionalidades:

### Parte 1: Detecção Básica de Colisões
- Exibir um retângulo grande (painel) e uma coleção de retângulos menores (peças)
- As peças podem ser arrastadas e soltas no painel
- Feedback visual:
  - **Vermelho**: a peça sobrepõe o limite do painel OU sobrepõe outra peça
  - **Azul**: a peça está em uma posição válida

### Parte 2: Avançado - Encaixe (Snapping)
Implemente encaixe inteligente: ao arrastar uma peça, encontre uma posição válida próxima (se existir) que:
- Não sobreponha outras peças
- Não se estenda para fora dos limites do painel

---

## API do QuadTree

Você tem acesso a uma estrutura de dados `QuadTree` para ajudar com o recurso de encaixe. A quadtree representa eficientemente regiões ocupadas e vazias do espaço 2D.

### Tipos
```typescript
interface Point {
  x: number;
  y: number;
}

interface Rectangle {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
```

### Construtor
```typescript
const qt = new QuadTree(bounds: Rectangle)
```

Cria uma nova quadtree cobrindo a região retangular especificada. Inicialmente, toda a região está vazia.

### Métodos

#### `insert(rect: Rectangle): void`

Insere um retângulo na quadtree, marcando a região sobreposta como ocupada (proibida).
```typescript
qt.insert({ minX: 100, minY: 100, maxX: 200, maxY: 150 });
```

#### `findNearestEmpty(point: Point): Point | null`

Encontra o ponto vazio mais próximo do ponto de consulta. Um ponto "vazio" é aquele que não está dentro de nenhum retângulo inserido.

Retorna `null` se não existir espaço vazio.
```typescript
const snapPosition = qt.findNearestEmpty({ x: 250, y: 180 });
if (snapPosition) {
  // Use snapPosition para posicionar a peça
}
```

### Funções Auxiliares

```typescript
// Aumenta um retângulo adicionando padding em todos os lados
function enlargeRectangle(
  rect: Rectangle,
  padX: number,
  padY: number
): Rectangle

// Cria um retângulo a partir de um ponto central e dimensões
function rectangleFromCenter(
  center: Point,
  width: number,
  height: number
): Rectangle
```

---

## Dicas e Spoilers

<details>
<summary><strong>Dica 1</strong></summary>

### O Insight Fundamental: Usando QuadTree para Regiões Proibidas

Ao posicionar uma peça, você precisa encontrar uma posição para seu **ponto central** de forma que a peça não sobreponha nada.

Em vez de pensar "onde esse retângulo pode caber?", transforme o problema em "onde esse ponto central pode ser colocado?"

### Abordagem

1. **Ao começar a arrastar uma peça:**
   - Crie uma nova QuadTree cobrindo uma região estendida ao redor do painel
   - Para cada peça **já posicionada**, aumente-a pela metade da largura e metade da altura da **peça arrastada**
   - Insira esses retângulos aumentados na quadtree

2. **Por que aumentar?**
   - Se você colocar o centro da peça arrastada no ponto P, a peça ocupará:
     - `[P.x - largura/2, P.x + largura/2]` horizontalmente
     - `[P.y - altura/2, P.y + altura/2]` verticalmente
   - Um retângulo aumentado representa todos os pontos centrais que causariam sobreposição

3. **Consulta para posição de encaixe:**
```typescript
   const draggedWidth = draggedPiece.maxX - draggedPiece.minX;
   const draggedHeight = draggedPiece.maxY - draggedPiece.minY;
   
   const qt = new QuadTree(extendedBounds);
   
   // Insere peças aumentadas
   placedPieces.forEach(piece => {
     const forbiddenZone = enlargeRectangle(
       piece,
       draggedWidth / 2,
       draggedHeight / 2
     );
     qt.insert(forbiddenZone);
   });
   
   // Encontra ponto central válido
   const snapPosition = qt.findNearestEmpty(currentMousePosition);
```

### Nota Matemática: Somas de Minkowski

Esta técnica de aumento está na verdade computando a [soma de Minkowski](https://pt.wikipedia.org/wiki/Adi%C3%A7%C3%A3o_de_Minkowski) da peça posicionada e da peça arrastada. Para retângulos alinhados aos eixos, a soma de Minkowski é simplesmente um retângulo aumentado, razão pela qual esta abordagem funciona tão elegantemente.

</details>

<details>
<summary><strong>Dica 2</strong></summary>

### O Problema: Tratando os Limites do Painel

A quadtree só conhece as peças posicionadas, não os limites do painel. Como evitamos que a peça arrastada saia do painel?

### Solução: Paredes de Limite

```typescript
// Cria paredes de limite ao redor de um painel
function createBoundaryWalls(
  panel: Rectangle,
  draggedRect: Rectangle,
  thickness?: number
): Rectangle[]
```

Trate os limites do painel como obstáculos adicionais criando retângulos de "parede" ao redor do painel:
```typescript
const walls = createBoundaryWalls(panel, draggedPiece);
walls.forEach(wall => qt.insert(wall));
```

A função auxiliar `createBoundaryWalls` cria quatro retângulos espessos:
- **Parede superior**: Bloqueia pontos centrais que colocariam a peça acima do painel
- **Parede inferior**: Bloqueia pontos centrais que colocariam a peça abaixo do painel
- **Parede esquerda**: Bloqueia pontos centrais que colocariam a peça à esquerda do painel
- **Parede direita**: Bloqueia pontos centrais que colocariam a peça à direita do painel

Essas paredes são posicionadas com base nas dimensões da peça arrastada para garantir que qualquer ponto central válido retornado por `findNearestEmpty` mantenha a peça completamente dentro do painel.

### Exemplo Completo
```typescript
const qt = new QuadTree(extendedBounds);

// Adiciona paredes de limite
const walls = createBoundaryWalls(panel, draggedPiece);
walls.forEach(wall => qt.insert(wall));

// Adiciona zonas proibidas para peças posicionadas
placedPieces.forEach(piece => {
  const forbiddenZone = enlargeRectangle(
    piece,
    draggedWidth / 2,
    draggedHeight / 2
  );
  qt.insert(forbiddenZone);
});

// Agora findNearestEmpty considera tanto peças QUANTO limites
const snapPosition = qt.findNearestEmpty(mousePosition);
```

</details>

---
