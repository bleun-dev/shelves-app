# Examen - ASM

Examen d'Assembleur ARM 32 bits - Part 2 v2 - 2023-2024 / durée : 1h30

**Communications interdites**

Il est formellement interdit de communiquer, que ce soit avec un humain ou une I.A. et/ou de partager un document ou une information.

**Actes non autorisés**
En application de la règle précédente, vous n'avez pas le droit d'accéder aux sites permettant de communiquer et/ou d'échanger des documents. Vous n'avez ainsi pas le droit d'aller sur Facebook (messenger), Discord, Google Drive, ...
Afin de vérifier qu'il n'y a eu aucune communication, l'historique de votre navigateur web pourra etre examiné. Vous n'avez donc pas le droit de supprimer l'historique de votre navigateur web (étant donné que c'est celui du compte exam que vous etes en train d'utiliser).

**Documents autorisés**

Vous avez droit à tous vos documents et notes, à (presque) tout internet, à condition de respecter les regles précedentes.

**Vous n'avez le droit à AUCUNE I.A., qu'elle soit gratuite ou payante. VOUS N'AVEZ NOTAMMENT PAS LE DROIT A COPILOT !!!**


# Structure
L’examen est divisé en 2 sections : 

- Section **instaban** :
Ces questions, très simples, correspondent à des savoirs essentiels, les bases de ce module, indispensables pour valider le module. Ces questions ne rapportent pas de points, mais ne pas répondre ou avoir faux à l’une de ces réponses implique l’invalidation directe du module et l’arrêt direct de la correction.
- Section **Story Mode** :
Les questions de cette section rapportent des points dans le barème standard, sur 20.


# Enoncé 

Vous avez dans le répertoire 3 fichiers : 
- "code.c", un programme en C
- "code.s", sa traduction en assembleur
- "reponses.txt", le fichier sur lequel vous devez répondre

**NE SERONT PRISE EN COMPTE QUE LES REPONSES INSCRITES DANS LE FICHIER "reponses.txt", ET POUSSEES A TEMPS SUR LE GITLAB DE L'ECOLE.**

Vous aurez besoin de lancer l'utilitaire suivant : 
```/opt/VisUAL2/VisUAL2.1.7.0.AppImage```
Si une erreur apparait lors du premier lancement, ce n'est pas grave. Tuez le processus avec un ```CTRL-C``` et recommencez.


# Instaban

## Question 0x00 

Inscrivez dans le fichier réponse : 
- votre nom et prénom
- le login du compte d'examen
- l'adresse IP de la machine de l'école (en 100.xxx.xxx.xxx)

## Question 0x01

Avec un CPU ayant une architecture 32 bits, quelle est la taille maximale de l'espace mémoire adressable :
- 32 bits
- 32 octets
- 64 Ko
- 4 Go
- 32 Go

Recopiez la ou les bonnes lignes dans le fichier réponse.

## Question 0x02

Le registre PC (Program Counter - R15) contient : 
- le décompte de programmes déjà exécuté
- le nombre d'instructions exécutées
- l'adresse mémoire de la prochaine instruction à exécuter
- le contenu de la prochaine instruction à exécuter (opcode + opérandes)

Recopiez la ou les bonnes lignes dans le fichier réponse.

## Question 0x03

Pour augmenter le nombre de registres utilisables de mon CPU, je dois :
- ajouter un nouveau disque SSD
- ajouter des barettes de RAM
- ajouter une nouvelle MMU
- je ne peux pas, le nombre de registres est une caratéristique physique du CPU

Recopiez la ou les bonnes lignes dans le fichier réponse.

## Question 0x04

```
int* f() {
    int a = 0xBAD;
    return &a;
}
```
En C, dans le cadre d'un programme plus grand, cette fonction ne fait pas ce qui est attendu parce qu'en ASM :
- la variable *a* est locale et donc __forcément__ dans un registre comme toute variable locale
- la variable *a* n'est plus valide à la sortie de la fonction car son stack frame a été dépilé (LMDFD final de la fonction)
- la variable *a* contient un trop grand nombre de bits à 1 pour une instruction sur 32 bits
- la fonction fait ce qui est attendu, retourne bien l'adresse de *a* et il n'y a aucun effet de bord si le programme écrit à cette adresse plus tard 

Recopiez la ou les bonnes lignes dans le fichier réponse.

# Story Mode

## Question 0x11

Il y a 2 erreurs de traduction du fichier C en fichier assembleur. 
Pour chacune de ces 2 erreurs, indiquez dans le fichier assembleur : 
- le numéro de la ligne assembleur qui est fausse
- la correction à apporter

## Question 0x12 

En considérant les 2 erreurs comme corrigées, et en suivant le formalisme de la pile déjà vu en TD et commencée dans le fichier reponse, complétez (et modifiez si besoin) le schéma de la pile **juste avant** l'execution de la ligne 97 (label *FINAL*) du fichier ASM.

Vous mettrez les valeurs des variables au même format que dans le code C correspodant (en décimal ou en hexa), et les adresses en hexa.
Vous ne mettrez pas les valeurs des registres sauvegardés, mais la signification de sauvegarde seulement - comme sur l'exemple donné en TD.

N'oubliez pas de mettre à jour BP et SP (qui ne sont donnés qu'à titre d'exemple dans la pile déjà écrite)

## Question 0x13

Si on décommente la ligne 12, quelle est la valeur affichée à l'écran ? (Il est bien sur interdit de compiler le fichier C pour répondre à cette question).
