#!/bin/bash
d=$1; n=$2; o=/home/claude/gen/out/$d-$n.html
IFS=- read y m dd <<< "$d"
cd /home/claude/gen/web/cgi-bin/missa && perl missa.pl command=prayMissa "date=$((10#$m))-$((10#$dd))-$y" 'version=Rubrics 1960 - 1960' lang1=Latin lang2=English Propers=1 content=1 rubrics=0 missanumber=$n > $o 2>/dev/null
